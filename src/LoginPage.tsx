import { FormEvent, useState } from 'react';
import { authLogin } from './api/client';
import { useI18n } from './i18n';

type LoginPageProps = {
  onLogin: (token: string) => void;
};

function LoginPage({ onLogin }: LoginPageProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await authLogin({
        body: { email, password },
        responseStyle: 'data',
      } as any);
      const data = 'data' in (response as any) ? (response as any).data : response;
      const token = data?.token;

      if (!token) {
        throw new Error('Login response did not include a token.');
      }

      onLogin(token);
    } catch (err) {
      setError(t('Invalid email or password.'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="brand-mark">S</div>
        <div>
          <p className="eyebrow">{t('Welcome back')}</p>
          <h1>Sugdio HR Hub</h1>
          <p className="page-description">{t('Sign in to manage employees, shifts, and planning data.')}</p>
        </div>

        <form className="employee-form" onSubmit={handleSubmit}>
          <label>
            {t('Email')}
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label>
            {t('Password')}
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          {error ? <div className="form-error">{error}</div> : null}

          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? t('Signing in...') : t('Sign in')}
          </button>
        </form>
      </section>
    </main>
  );
}

export default LoginPage;
