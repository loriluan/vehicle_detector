# -*- coding: utf-8 -*-
import os
import re
from pathlib import Path

try:
    from dotenv import load_dotenv
    _env = Path(__file__).resolve().parents[2] / '.env'
    if _env.exists():
        load_dotenv(_env)
except ImportError:
    pass

ENDPOINT = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'

PROMPT = (
    '请仔细观察这张路口照片，分别数出南北方向和东西方向等待或行驶的车辆数量。'
    '如果图片无法明确区分方向，请估算两个主要方向的车辆数。'
    '只输出两个整数，格式严格为：南北:X 东西:Y，不要输出其他内容。'
)


def _api_key() -> str:
    key = os.environ.get('QIANWEN_API_KEY', '')
    if not key:
        raise ValueError('QIANWEN_API_KEY 未配置，请在项目根目录的 .env 文件中添加')
    return key


def count_vehicles(image_b64: str, mime: str = 'image/jpeg', model: str = 'qwen-vl-max') -> dict:
    """
    调用通义千问 VL 识别图片中南北/东西方向车辆数。
    返回 {'ns': int, 'ew': int, 'raw': str}，失败时抛出 ValueError。
    """
    try:
        import requests as req
    except ImportError:
        raise RuntimeError('requests 未安装，请执行 pip install requests')

    payload = {
        'model': model,
        'messages': [{
            'role': 'user',
            'content': [
                {'type': 'image_url', 'image_url': {'url': f'data:{mime};base64,{image_b64}'}},
                {'type': 'text', 'text': PROMPT},
            ],
        }],
    }
    headers = {
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {_api_key()}',
    }

    resp = req.post(ENDPOINT, json=payload, headers=headers, timeout=60)
    if resp.status_code != 200:
        raise ValueError(f'API 请求失败：{resp.status_code} {resp.text}')

    text = resp.json()['choices'][0]['message']['content'].strip()
    ns_match = re.search(r'南北[：:]\s*(\d+)', text)
    ew_match = re.search(r'东西[：:]\s*(\d+)', text)
    if not (ns_match and ew_match):
        raise ValueError(f'AI 返回格式无法解析：{text}')

    return {'ns': int(ns_match.group(1)), 'ew': int(ew_match.group(1)), 'raw': text}
