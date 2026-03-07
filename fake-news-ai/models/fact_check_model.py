from transformers import pipeline

fact_checker = pipeline(
    "text-classification",
    model="MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli"
)

def verify_claim(text):

    result = fact_checker(text)

    return result