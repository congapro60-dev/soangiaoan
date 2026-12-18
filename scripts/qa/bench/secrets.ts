import { execFileSync } from 'node:child_process';
/** Nạp khoá từ Secret Manager vào process.env của chính tiến trình này; không in, không ghi file. */
export const loadSecrets = (names: string[]) => {
  const gcloud = process.platform === 'win32' ? 'gcloud.cmd' : 'gcloud';
  const read = (name: string) => execFileSync(gcloud, ['secrets', 'versions', 'access', 'latest', '--secret', name, '--project', 'smartplan-ai-14200'], { encoding: 'utf8', shell: true }).trim();
  const sa = JSON.parse(read('FIREBASE_SERVICE_ACCOUNT_KEY'));
  process.env.FIREBASE_PROJECT_ID = sa.project_id; process.env.FIREBASE_CLIENT_EMAIL = sa.client_email; process.env.FIREBASE_PRIVATE_KEY = sa.private_key;
  for (const name of names) process.env[name] = read(name);
};
