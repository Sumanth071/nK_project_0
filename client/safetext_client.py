"""Reusable Python Client SDK for integrating SafeText AI into external applications."""
from pathlib import Path
from typing import Any, Dict, Optional, Union
import httpx


class SafeTextClient:
    """Typed synchronous/async-friendly Python client for the SafeText AI REST API."""

    def __init__(
        self,
        base_url: str = "http://127.0.0.1:8000/api/v1",
        token: Optional[str] = None,
        timeout: float = 30.0,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.timeout = timeout

    def _headers(self) -> Dict[str, str]:
        headers: Dict[str, str] = {}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers

    def health(self) -> Dict[str, Any]:
        root = self.base_url.rsplit("/api/", 1)[0]
        res = httpx.get(f"{root}/health", timeout=self.timeout)
        res.raise_for_status()
        return res.json()

    def login(self, email: str, password: str) -> Dict[str, Any]:
        res = httpx.post(
            f"{self.base_url}/auth/login",
            json={"email": email, "password": password},
            timeout=self.timeout,
        )
        res.raise_for_status()
        data = res.json()
        self.token = data["access_token"]
        return data

    def check_text(
        self,
        text: str,
        language_hint: str = "auto",
        include_explanation: bool = True,
    ) -> Dict[str, Any]:
        res = httpx.post(
            f"{self.base_url}/moderation/analyze",
            headers=self._headers(),
            json={
                "text": text,
                "language_hint": language_hint,
                "include_explanation": include_explanation,
            },
            timeout=self.timeout,
        )
        res.raise_for_status()
        return res.json()

    def predict_stateless(self, text: str, language_hint: str = "auto") -> Dict[str, Any]:
        res = httpx.post(
            f"{self.base_url}/moderation/predict",
            headers=self._headers(),
            json={"text": text, "language_hint": language_hint, "include_explanation": False},
            timeout=self.timeout,
        )
        res.raise_for_status()
        return res.json()

    def check_image(
        self,
        image_path: Union[str, Path],
        context_text: str = "",
        include_explanation: bool = True,
    ) -> Dict[str, Any]:
        path = Path(image_path)
        with path.open("rb") as fh:
            files = {"file": (path.name, fh, "application/octet-stream")}
            data = {"include_explanation": str(include_explanation).lower()}
            if context_text:
                data["context_text"] = context_text
            res = httpx.post(
                f"{self.base_url}/moderation/analyze-image",
                headers=self._headers(),
                files=files,
                data=data,
                timeout=self.timeout,
            )
        res.raise_for_status()
        return res.json()

    def rewrite_respectfully(
        self,
        text: Optional[str] = None,
        record_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        payload: Dict[str, Any] = {}
        if record_id:
            payload["record_id"] = record_id
        elif text:
            payload["text"] = text
        else:
            raise ValueError("Provide either 'text' or 'record_id'.")
        res = httpx.post(
            f"{self.base_url}/moderation/rewrite",
            headers=self._headers(),
            json=payload,
            timeout=self.timeout,
        )
        res.raise_for_status()
        return res.json()

    def get_active_policy(self) -> Dict[str, Any]:
        res = httpx.get(
            f"{self.base_url}/policies/active",
            headers=self._headers(),
            timeout=self.timeout,
        )
        res.raise_for_status()
        return res.json()
