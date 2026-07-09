import os

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://localhost:5432/family_order")
DEEPSEEK_API_KEY = os.environ.get("DEEPSEEK_API_KEY", "")
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"
