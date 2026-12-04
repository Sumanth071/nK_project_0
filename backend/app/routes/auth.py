from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.database import get_db
from app.middleware.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    serialize_user,
    verify_password,
)
from app.models.schemas import (
    TokenOut,
    UserChangePassword,
    UserCreate,
    UserLogin,
    UserOut,
    UserUpdateProfile,
)
from app.services.audit import log_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
async def register(payload: UserCreate, db: AsyncIOMotorDatabase = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc)
    user_doc = {
        "full_name": payload.full_name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "role": "user",
        "is_active": True,
        "preferred_language": payload.preferred_language,
        "created_at": now,
    }
    res = await db.users.insert_one(user_doc)
    user_doc["_id"] = res.inserted_id
    user_id = str(res.inserted_id)

    await log_audit_event(
        db,
        actor_id=user_id,
        actor_role="user",
        action="USER_REGISTERED",
        target_type="user",
        target_id=user_id,
        metadata={"email": email},
    )

    token = create_access_token(user_id=user_id, role="user")
    return TokenOut(access_token=token, user=UserOut(**serialize_user(user_doc)))


async def _authenticate_user(db: AsyncIOMotorDatabase, email: str, password: str) -> dict:
    user = await db.users.find_one({"email": email.lower().strip()})
    if not user or not verify_password(password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Contact an administrator.",
        )
    return user


@router.post("/login", response_model=TokenOut)
async def login(payload: UserLogin, db: AsyncIOMotorDatabase = Depends(get_db)):
    user = await _authenticate_user(db, payload.email, payload.password)
    user_id = str(user["_id"])
    await log_audit_event(
        db,
        actor_id=user_id,
        actor_role=user["role"],
        action="USER_LOGIN",
        target_type="user",
        target_id=user_id,
    )
    token = create_access_token(user_id=user_id, role=user["role"])
    return TokenOut(access_token=token, user=UserOut(**serialize_user(user)))


@router.post("/token", include_in_schema=False)
async def oauth2_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """OAuth2 password flow helper so Swagger UI 'Authorize' works cleanly."""
    user = await _authenticate_user(db, form_data.username, form_data.password)
    token = create_access_token(user_id=str(user["_id"]), role=user["role"])
    return {"access_token": token, "token_type": "bearer"}


@router.post("/logout")
async def logout(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="USER_LOGOUT",
        target_type="user",
        target_id=current_user["id"],
    )
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserOut)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserOut(**current_user)


@router.patch("/me", response_model=UserOut)
async def update_profile(
    payload: UserUpdateProfile,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    updates = {}
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name.strip()
    if payload.preferred_language is not None:
        updates["preferred_language"] = payload.preferred_language.strip()

    if updates:
        query = {"_id": ObjectId(current_user["id"])} if ObjectId.is_valid(current_user["id"]) else {"_id": current_user["id"]}
        await db.users.update_one(query, {"$set": updates})
        updated = await db.users.find_one(query)
        await log_audit_event(
            db,
            actor_id=current_user["id"],
            actor_role=current_user["role"],
            action="PROFILE_UPDATED",
            target_type="user",
            target_id=current_user["id"],
            metadata=updates,
        )
        return UserOut(**serialize_user(updated))
    return UserOut(**current_user)


@router.post("/change-password")
async def change_password(
    payload: UserChangePassword,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {"_id": ObjectId(current_user["id"])} if ObjectId.is_valid(current_user["id"]) else {"_id": current_user["id"]}
    user_doc = await db.users.find_one(query)
    if not user_doc or not verify_password(payload.current_password, user_doc.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    await db.users.update_one(query, {"$set": {"password_hash": hash_password(payload.new_password)}})
    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="PASSWORD_CHANGED",
        target_type="user",
        target_id=current_user["id"],
    )
    return {"message": "Password updated successfully."}
