
import os
import time
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=os.getenv("OPENROUTER_API_KEY"),
    timeout=60
)

MODEL = "nvidia/nemotron-3.5-lightning:free"

print("\n======================================")
print("       SMARTESTATE AI CHATBOT TEST")
print("======================================")

start = time.time()

try:
    response = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "system",
                "content": """
You are SmartEstate AI, an expert real estate assistant.

Rules:
1. Give accurate and useful answers.
2. Never invent property prices, locations or market data.
3. If information is missing, clearly say so.
4. Explain concepts in simple English.
5. Never reveal internal reasoning.
6. Give a clear final answer with an example when useful.
"""
            },
            {
                "role": "user",
                "content": """
Explain house price prediction in simple words.

Give:
1. Meaning
2. Important factors
3. One realistic example
4. How machine learning predicts the price
"""
            }
        ],
        max_tokens=900,
        temperature=0.2,
        extra_body={
            "reasoning": {
                "max_tokens": 256,
                "exclude": True
            }
        }
    )

    elapsed = time.time() - start
    choice = response.choices[0]
    answer = choice.message.content

    print("\nSTATUS:", "SUCCESS" if answer else "EMPTY RESPONSE")
    print("MODEL:", MODEL)
    print("FINISH REASON:", choice.finish_reason)

    print("\n---------- AI ANSWER ----------")
    print(answer or "No final answer returned.")

    print("\n---------- PERFORMANCE ----------")
    print(f"Response Time: {elapsed:.2f} seconds")
    print("Token Usage:", response.usage)

    if response.usage:
        details = response.usage.completion_tokens_details
        if details:
            print("Reasoning Tokens:", details.reasoning_tokens)

    if answer and choice.finish_reason == "stop":
        print("\nCHATBOT TEST PASSED")
    else:
        print("\nCHECK RESPONSE: INCOMPLETE OR EMPTY")

except Exception as e:
    print("\nCHATBOT TEST FAILED")
    print("ERROR TYPE:", type(e).__name__)
    print("ERROR:", str(e))

print("\n======================================")
