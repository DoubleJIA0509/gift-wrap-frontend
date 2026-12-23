FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Hugging Face Spaces 要求使用 7860 端口
EXPOSE 7860

# 把 main:app 替换成你 main.py 里实际的 FastAPI 应用变量名
# 如果你的 main.py 里是 app = FastAPI()，就写 main:app
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]