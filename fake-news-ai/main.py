from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

from models.fake_news_model import predict_fake_news
from models.fact_check_model import verify_claim
from models.ner_model import extract_entities
from models.evidence_model import search_evidence
from models.glm_explainer import generate_glm_explanation, GLMExplainerError

try:
    import numpy as _np  # type: ignore
except Exception:  # pragma: no cover
    _np = None  # type: ignore


app = FastAPI()


class Post(BaseModel):
    text: str


def _to_jsonable(value):

    if _np is not None:
        if isinstance(value, _np.generic):
            return value.item()
        if isinstance(value, _np.ndarray):
            return value.tolist()

    if isinstance(value, dict):
        return {str(k): _to_jsonable(v) for k, v in value.items()}

    if isinstance(value, (list, tuple, set)):
        return [_to_jsonable(v) for v in value]

    return value


def build_simple_explanation(post: str, fake_result, fact_result, entities, evidence) -> str:

    sentences = []

    # 1) Fake news classifier summary
    verdict = None
    confidence = None

    if isinstance(fake_result, dict):
        label = fake_result.get("label") or fake_result.get("prediction")
        if isinstance(label, str):
            verdict = label.upper()

        fake_prob = fake_result.get("fake_probability")
        real_prob = fake_result.get("real_probability")
        if isinstance(fake_prob, (int, float)) and isinstance(real_prob, (int, float)):
            confidence = max(fake_prob, real_prob)
    elif isinstance(fake_result, str):
        verdict = fake_result.upper()

    if verdict == "FAKE":
        msg = "The AI model thinks this post is likely FAKE."
    elif verdict == "REAL":
        msg = "The AI model thinks this post is likely REAL."
    else:
        msg = "The AI model is not fully sure if this post is fake or real."

    if confidence is not None:
        msg += f" (confidence about {int(confidence * 100)}%)."

    sentences.append(msg)

    # 2) Fact-check pipeline summary (MNLI-style output)
    if isinstance(fact_result, list) and fact_result:
        first = fact_result[0]
        if isinstance(first, dict):
            label = first.get("label")
            score = first.get("score")

            if isinstance(label, str):
                label_upper = label.upper()
                if label_upper == "ENTAILMENT":
                    phrase = "seem to SUPPORT the claim"
                elif label_upper == "CONTRADICTION":
                    phrase = "seem to CONTRADICT the claim"
                elif label_upper == "NEUTRAL":
                    phrase = "do not clearly support or contradict the claim"
                else:
                    phrase = f"are classified as '{label}' for this claim"

                if isinstance(score, (int, float)):
                    sentences.append(
                        f"External evidence signals {phrase} (confidence about {int(score * 100)}%)."
                    )
                else:
                    sentences.append(f"External evidence signals {phrase}.")

    # 3) Named entity overview
    entity_names = []
    if isinstance(entities, list):
        for e in entities:
            if isinstance(e, dict):
                name = e.get("word") or e.get("entity_group") or e.get("entity")
                if isinstance(name, str):
                    cleaned = name.strip()
                    if cleaned and cleaned not in entity_names:
                        entity_names.append(cleaned)
            if len(entity_names) >= 5:
                break

    if entity_names:
        sentences.append(
            "Key names or topics mentioned in the post include: "
            + ", ".join(entity_names)
            + "."
        )

    # 4) Evidence snippet from the semantic search
    if isinstance(evidence, str) and evidence.strip():
        sentences.append("Example related evidence: " + evidence.strip())

    return " ".join(sentences)


# Allow browser extension requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/verify")
def verify(post: Post):

    fake_result = None
    fact_result = None
    entities = None
    evidence = None

    debug_errors = {}

    try:
        fake_result = predict_fake_news(post.text)
    except Exception as e:
        fake_result = {"label": "UNKNOWN"}
        debug_errors["fake_news_error"] = str(e)

    try:
        fact_result = verify_claim(post.text)
    except Exception as e:
        fact_result = {"error": str(e)}
        debug_errors["fact_check_error"] = str(e)

    try:
        entities = extract_entities(post.text)
    except Exception as e:
        entities = []
        debug_errors["ner_error"] = str(e)

    try:
        evidence = search_evidence(post.text)
    except Exception as e:
        evidence = ""
        debug_errors["evidence_error"] = str(e)

    glm_analysis = None
    try:
        glm_analysis = generate_glm_explanation(
            post.text,
            fake_result,
            fact_result,
            entities,
            evidence,
        )
    except GLMExplainerError as e:
        debug_errors["glm_explainer_error"] = str(e)
    except Exception as e:  # pragma: no cover
        debug_errors["glm_explainer_error"] = f"Unexpected GLM error: {e}"

    safe_fake = _to_jsonable(fake_result)
    safe_fact = _to_jsonable(fact_result)
    safe_entities = _to_jsonable(entities)
    safe_evidence = _to_jsonable(evidence)
    safe_debug = _to_jsonable(debug_errors)

    if glm_analysis is not None:
        analysis = glm_analysis
    else:
        analysis = build_simple_explanation(
            post.text,
            safe_fake,
            safe_fact,
            safe_entities,
            safe_evidence,
        )

    return {
        "claim": post.text,
        "fake_news_result": safe_fake,
        "fact_check": safe_fact,
        "entities": safe_entities,
        "evidence": safe_evidence,
        "analysis": analysis,
        "debug": safe_debug,
    }