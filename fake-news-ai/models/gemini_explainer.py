import google.generativeai as genai
import os

# Configure Gemini API
genai.configure(api_key=os.getenv("AIzaSyAhUkJg_kahca6l0lyiR_aC-UwidCZIp6Q"))

model = genai.GenerativeModel("gemini-1.5-flash")


def generate_explanation(post, fake_result, fact_result, entities, evidence):

    prompt = f"""
You are a misinformation detection assistant.

Claim:
{post}

Fake news model output:
{fake_result}

Fact verification result:
{fact_result}

Entities detected:
{entities}

Evidence found:
{evidence}

Explain clearly if this claim is misinformation.
Use simple language in 3-4 sentences.
"""

    try:

        response = model.generate_content(prompt)

        if response and hasattr(response, "text"):
            return response.text

        return "Could not generate explanation."

    except Exception as e:

        return f"Gemini error: {str(e)}"