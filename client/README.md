# SafeText AI — Client Integration Module

Drop-in client SDKs for integrating SafeText AI moderation, sentence-level XAI, image vision + OCR scanning, and Gemini respectful rewriting into external apps.

## Python Client (`safetext_client.py`)

```python
from client.safetext_client import SafeTextClient

sdk = SafeTextClient(base_url="http://127.0.0.1:8000/api/v1")
sdk.login("user@safetext.ai", "User@1234")

result = sdk.check_text("Thank you for sharing the proposal!")
print(result["decision"], result["explanation"]["human_explanation"])

# Image moderation + OCR + Visual XAI
img_result = sdk.check_image("meme.png", context_text="Check this post")
print(img_result["decision"], img_result["image_data"]["extracted_text"])
```

## JavaScript Client (`safetextClient.js`)

```javascript
import { SafeTextClient } from './safetextClient.js';

const sdk = new SafeTextClient({ baseUrl: 'http://127.0.0.1:8000/api/v1' });
await sdk.login('user@safetext.ai', 'User@1234');

const verdict = await sdk.checkText('You are completely incompetent!');
if (verdict.decision !== 'APPROVED') {
  const rewrite = await sdk.rewriteRespectfully({ recordId: verdict.id });
  console.log('Suggested kind rewrite:', rewrite.rewritten_text);
}
```
