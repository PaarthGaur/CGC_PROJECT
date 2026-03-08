import json
import os
from typing import Any

try:
    from zai import ZhipuAiClient  # type: ignore
except Exception:  # pragma: no cover
    ZhipuAiClient = None  # type: ignore


GLM_MODEL_NAME = os.getenv("GLM_MODEL_NAME", "glm-4.7-flash")
GLM_API_KEY_ENV = "ZHIPU_API_KEY"


class GLMExplainerError(Exception):
    """Raised when the GLM explainer cannot produce an analysis."""


def _format_structured_value(value: Any) -> str:
    try:
        return json.dumps(value, ensure_ascii=False, indent=2)
    except TypeError:
        return str(value)


def build_glm_prompt(
    claim: str,
    fake_result: Any,
    fact_result: Any,
    entities: Any,
    evidence: Any,
) -> str:
    return (
        "You are a misinformation expert.\n\n"
        f"Claim: {claim}\n\n"
        "Results:\n"
        f"- Classifier: {_format_structured_value(fake_result)}\n"
        f"- Fact Check: {_format_structured_value(fact_result)}\n"
        f"- Entities: {_format_structured_value(entities)}\n"
        f"- Evidence: {_format_structured_value(evidence)}\n\n"
        "Task:\n"
        "1. Decide whether this claim is likely true, false, or uncertain.\n"
        "2. Write a clear explanation (3–5 sentences) in plain English.\n"
        "3. Cite specific evidence and model signals.\n"
        "4. If the signals conflict or are weak, say that uncertainty explicitly.\n\n"
        "Respond with only the explanation text, no bullet points or headings."
    )


def generate_glm_explanation(
    claim: str,
    fake_result: Any,
    fact_result: Any,
    entities: Any,
    evidence: Any,
) -> str:
    """
    Call GLM-4.7-Flash to generate a short explanation that combines
    the outputs of all sub-models.
    """

    if ZhipuAiClient is None:
        raise GLMExplainerError(
            "zai-sdk is not installed; install `zai-sdk` to use GLM-4.7-Flash."
        )

    api_key = os.getenv(GLM_API_KEY_ENV)
    if not api_key:
        raise GLMExplainerError(
            f"Missing API key. Please set the {GLM_API_KEY_ENV} environment variable."
        )

    client = ZhipuAiClient(api_key=api_key)

    system_prompt = (
        "You are an expert analyst specializing in online misinformation and fake news. "
        "You combine classifier outputs, fact-checking scores, named entities, and evidence snippets "
        "to assess whether a claim is likely fake or real. You always explain uncertainty honestly and "
        "avoid overconfidence when signals are weak or contradictory."
    )

    user_prompt = build_glm_prompt(
        claim=claim,
        fake_result=fake_result,
        fact_result=fact_result,
        entities=entities,
        evidence=evidence,
    )

    try:
        response = client.chat.completions.create(
            model=GLM_MODEL_NAME,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            max_tokens=512,
            temperature=0.2,
        )
    except Exception as exc:
        raise GLMExplainerError(f"GLM API request failed: {exc}") from exc

    if not getattr(response, "choices", None):
        raise GLMExplainerError("GLM API returned no choices.")

    message = response.choices[0].message

    content = None
    if isinstance(message, dict):
        content = message.get("content")
    else:
        content = getattr(message, "content", None)

    if not content:
        content = str(message)

    text = str(content).strip()
    if not text:
        raise GLMExplainerError("GLM API returned an empty analysis.")

    return text

