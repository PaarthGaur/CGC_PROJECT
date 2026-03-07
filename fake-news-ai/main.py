from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

from models.fake_news_model import predict_fake_news
from models.fact_check_model import verify_claim
from models.ner_model import extract_entities
from models.evidence_model import search_evidence
from models.gemini_explainer import generate_explanation

app = FastAPI()

class Post(BaseModel):
    text: str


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

    fake_result = predict_fake_news(post.text)

    fact_result = verify_claim(post.text)

    entities = extract_entities(post.text)

    evidence = search_evidence(post.text)

    explanation = generate_explanation(
        post.text,
        fake_result,
        fact_result,
        entities,
        evidence
    )

    return {
        "claim": post.text,
        "fake_news_result": fake_result,
        "fact_check": fact_result,
        "entities": entities,
        "evidence": evidence,
        "analysis": explanation
    }