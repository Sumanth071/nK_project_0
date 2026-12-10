/**
 * Reusable JavaScript Client SDK for integrating SafeText AI into web or Node apps.
 */
export class SafeTextClient {
  constructor({ baseUrl = 'http://127.0.0.1:8000/api/v1', token = null } = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
  }

  _authHeaders(extra = {}) {
    return this.token
      ? { ...extra, Authorization: `Bearer ${this.token}` }
      : { ...extra };
  }

  async _request(path, options = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || `SafeText API error (${res.status})`);
    }
    return data;
  }

  async login(email, password) {
    const data = await this._request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    this.token = data.access_token;
    return data;
  }

  checkText(text, { languageHint = 'auto', includeExplanation = true } = {}) {
    return this._request('/moderation/analyze', {
      method: 'POST',
      headers: this._authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        text,
        language_hint: languageHint,
        include_explanation: includeExplanation,
      }),
    });
  }

  checkImage(fileOrBlob, { contextText = '', includeExplanation = true } = {}) {
    const formData = new FormData();
    formData.append('file', fileOrBlob);
    if (contextText) formData.append('context_text', contextText);
    formData.append('include_explanation', String(includeExplanation));

    return this._request('/moderation/analyze-image', {
      method: 'POST',
      headers: this._authHeaders(),
      body: formData,
    });
  }

  rewriteRespectfully({ text, recordId } = {}) {
    return this._request('/moderation/rewrite', {
      method: 'POST',
      headers: this._authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(recordId ? { record_id: recordId } : { text }),
    });
  }

  getActivePolicy() {
    return this._request('/policies/active', {
      headers: this._authHeaders(),
    });
  }
}

export default SafeTextClient;
