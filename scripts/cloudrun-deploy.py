"""Dựng và triển khai lên Google Cloud Run (dịch vụ `giaoandewey`).

Chạy:  python scripts/cloudrun-deploy.py
- Dựng dist/ + server-dist/ trên máy (npm run build:cloudrun) rồi gửi lên Cloud Build dựng ảnh từ Dockerfile.
- Khoá bí mật lấy từ Secret Manager (nhập bằng scripts/cloudrun-nhap-khoa.py); khoá nào chưa có thì bỏ qua.
"""
import json
import subprocess
import sys

sys.stdout.reconfigure(encoding='utf-8')

PROJECT = 'smartplan-ai-14200'
REGION = 'asia-east1'  # vùng Tier 1 (có hạn mức miễn phí của Cloud Run), gần Việt Nam
SERVICE = 'giaoandewey'
GCLOUD = 'gcloud.cmd' if sys.platform == 'win32' else 'gcloud'
NPM = 'npm.cmd' if sys.platform == 'win32' else 'npm'

SECRET_NAMES = [
    'FIREBASE_SERVICE_ACCOUNT_KEY', 'AUTO_GRADE_CRON_SECRET',
    'GRADING_VILAO_API_KEY', 'TEXT_PSHARE_API_KEY', 'TEXT_OPENCODE_API_KEY',
    'DEEPSEEK_FALLBACK_KEYS', 'GEMINI_API_KEY', 'GRADING_GEMINI_API_KEY', 'SEPAY_WEBHOOK_KEY',
    'ZALO_BOT_ID', 'ZALO_BOT_TOKEN', 'ZALO_BOT_WEBHOOK_SECRET', 'ZALO_BOT_ALLOWED_IDS',
    'MATHVERSE_CREATE_KEY',
]
PLAIN_ENV = {
    'ZALO_DEADLINE_ENABLED': 'false',
    'ZALO_DEADLINE_QUOTA_VERIFIED': 'false',
    'ZALO_DEADLINE_REAL_APPROVED': 'false',
    # 02/12: đo 3 bài có điểm chuẩn: spd/gemini-3.7-flash-high sát điểm giáo viên nhất (lệch 0–0,4), rẻ hơn 3.8 7%;
    # pca đang chờ xác nhận giá (423) nên bỏ khỏi chuỗi. Dự phòng: spd 3.8 (ổn định 98%).
    # 27/11: chọn theo số liệu 7 ngày trên Vilao: spd -high thành công 97,6% (điểm kiểm thử 80) nên làm chính;
    # bfly đang chờ xác nhận giá (tăng 100 lần, từ chối mọi yêu cầu); jet chỉ 40% nên bỏ; pca 87,5% làm dự phòng khác nhà cung cấp.
    # 28/11: test cùng prompt giải đề trên G11 Đề 1 và G12 Đề 2 (22 câu): pca đúng hết, chia điểm đúng thể thức,
    # không bị cắt (24k token, finish=stop); spd sai 1 ý Đúng/Sai mỗi đề và chia điểm sai; bfly 403 (khoá chưa đăng ký).
    # → pca làm chính, spd dự phòng.
    # 07/12: bản đang chạy dùng chuỗi này. Giữ khớp với web thật: 15/12 chạy script còn giá trị cũ đã làm đổi nhầm model chấm.
    'GRADING_VILAO_MODEL': 'jpt/gpt-6.2-astra',
    # 26/11: người bán Gemini dự phòng (đã gắn vào khoá chấm bài trên vilao.ai). Nhiều model cách nhau ';'.
    'GRADING_VILAO_BACKUP_MODELS': 'occ/claude-haiku-5-5;jpt/gpt-6-luna',
    # 26/11: bỏ hẳn xKiro (chủ máy chốt) — model GPT/GLM quá giờ với bài thật.
}


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    print('$', ' '.join(cmd[:6]), '...' if len(cmd) > 6 else '')
    return subprocess.run(cmd, check=True, **kw)


def existing_secrets() -> set[str]:
    out = subprocess.run([GCLOUD, 'secrets', 'list', '--project', PROJECT, '--format=json'], check=True, capture_output=True).stdout
    return {item['name'].rsplit('/', 1)[-1] for item in json.loads(out)}


def service_aliases(primary: str) -> str:
    r = subprocess.run([GCLOUD, 'run', 'services', 'describe', SERVICE, '--region', REGION, '--project', PROJECT, '--format=json'], capture_output=True)
    try:
        urls = json.loads(json.loads(r.stdout)['metadata']['annotations'].get('run.googleapis.com/urls', '[]'))
    except Exception:
        urls = []
    return ';'.join(u for u in urls if u != primary)


def service_url() -> str:
    r = subprocess.run([GCLOUD, 'run', 'services', 'describe', SERVICE, '--region', REGION, '--project', PROJECT, '--format=value(status.url)'],
                       capture_output=True, text=True)
    return r.stdout.strip()


def main() -> None:
    run([NPM, 'run', 'build:cloudrun'])
    have = existing_secrets()
    secrets = [f'{name}={name}:latest' for name in SECRET_NAMES if name in have]
    missing = [name for name in SECRET_NAMES if name not in have]
    if missing:
        print('Chưa có khoá (bỏ qua):', ', '.join(missing))
    env = dict(PLAIN_ENV)
    url = service_url()
    if url:
        env['APP_ORIGIN'] = url
        aliases = service_aliases(url)
        if aliases:
            env['APP_ORIGIN_ALIASES'] = aliases
    run([GCLOUD, 'run', 'deploy', SERVICE, '--source', '.', '--region', REGION, '--project', PROJECT,
         '--allow-unauthenticated', '--cpu', '1', '--memory', '1Gi', '--concurrency', '40',
         '--timeout', '900', '--min-instances', '0', '--max-instances', '4', '--cpu-boost',
         '--set-env-vars', ','.join(f'{k}={v}' for k, v in env.items()),
         '--set-secrets', ','.join(secrets), '--quiet'])
    url = service_url()
    if url and env.get('APP_ORIGIN') != url:
        # Lần đầu chưa biết địa chỉ: gắn APP_ORIGIN sau khi dịch vụ đã có URL.
        run([GCLOUD, 'run', 'services', 'update', SERVICE, '--region', REGION, '--project', PROJECT,
             '--update-env-vars', f'APP_ORIGIN={url}', '--quiet'])
    print('Địa chỉ web:', url)


if __name__ == '__main__':
    main()
