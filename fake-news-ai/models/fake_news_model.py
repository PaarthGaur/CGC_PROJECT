from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

model_name = "divyanshu-chauhan-7786/fake-news-roberta"

tokenizer = AutoTokenizer.from_pretrained(model_name)
model = AutoModelForSequenceClassification.from_pretrained(model_name)

def predict_fake_news(text):

    inputs = tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        padding=True
    )

    outputs = model(**inputs)

    probs = torch.nn.functional.softmax(outputs.logits, dim=-1)

    fake_prob = probs[0][1].item()
    real_prob = probs[0][0].item()

    label = "FAKE" if fake_prob > real_prob else "REAL"

    return {
        "label": label,
        "fake_probability": fake_prob,
        "real_probability": real_prob
    }