import { useState } from 'react'
import { motion } from 'motion/react'
import './Login.css'
import { translateAuthError } from './cloud.js'
import ThemeToggle from './ThemeToggle'

/* Tela de login / criar conta / esqueci a senha — identidade MB Studio. */
/* Painel de marca do login — identidade MB Studio "A Diagonal":
   selo oficial, wordmark Syne gigante e a diagonal lima do
   monograma como grafismo. Sempre preto #0A0A0A nos dois temas
   (é a peça de marca; o formulário ao lado segue o tema). */
function LoginHero() {
  return (
    <section className="login-hero">
      <span className="login-diagonal" aria-hidden="true" />
      <div className="login-hero-top">
        <img
          className="login-seal"
          src={`${import.meta.env.BASE_URL}selo-mb-studio.png`}
          alt="Selo MB Studio"
        />
        <span className="login-hero-tag">BRANDING + IA</span>
      </div>
      <div className="login-hero-brand">
        <div className="login-wordmark">
          MB <span className="login-wordmark-outline">STUDIO</span>
          <span className="login-wordmark-slash" aria-hidden="true" />
        </div>
        <div className="login-byline">BY MB DESIGN</div>
        <p className="login-hero-copy">
          Carrosséis, clientes, leads e financeiro do seu estúdio —
          num lugar só, na nuvem.
        </p>
      </div>
      <div className="login-hero-foot" aria-hidden="true">
        <span>CARROSSÉIS</span>
        <span>CLIENTES</span>
        <span>LEADS</span>
        <span>1080×1350</span>
      </div>
    </section>
  )
}

export default function Login({ supabase }) {
  const [mode, setMode] = useState('entrar') // entrar | criar | recuperar
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function switchMode(next) {
    setMode(next)
    setError('')
    setNotice('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'entrar') {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (authError) throw authError
        // O App escuta a sessão e abre o Studio automaticamente.
      } else if (mode === 'criar') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })
        if (authError) throw authError
        if (!data.session) {
          setNotice(
            'Conta criada! Enviamos um link de confirmação para seu e-mail — clica nele e depois entra aqui.',
          )
          setMode('entrar')
        }
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.href,
        })
        if (authError) throw authError
        setNotice('Se esse e-mail tiver conta, enviamos um link para redefinir a senha.')
      }
    } catch (authError) {
      setError(translateAuthError(authError))
    } finally {
      setBusy(false)
    }
  }

  const titles = {
    entrar: 'Bem-vindo de volta.',
    criar: 'Crie sua conta.',
    recuperar: 'Esqueci a senha.',
  }

  return (
    <div className="login-shell">
      <LoginHero />
      <ThemeToggle className="login-theme-toggle" />
      <motion.div
        className="login-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      >

        <div className="login-eyebrow">BRANDING + IA · NUVEM</div>
        <h1 className="login-title">{titles[mode]}</h1>
        <p className="login-copy">
          {mode === 'recuperar'
            ? 'Informe seu e-mail e enviamos um link para criar uma senha nova.'
            : 'Seus clientes, carrosséis e leads salvos na nuvem — loga de qualquer aparelho e tá tudo lá.'}
        </p>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-field">
            <span>E-MAIL</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="voce@exemplo.com"
            />
          </label>

          {mode !== 'recuperar' && (
            <label className="login-field">
              <span>SENHA</span>
              <input
                type="password"
                autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Mínimo 6 caracteres"
              />
            </label>
          )}

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="login-notice" role="status">
              {notice}
            </div>
          )}

          <motion.button
            type="submit"
            className="login-submit"
            disabled={busy}
            whileTap={{ scale: 0.98 }}
          >
            {busy
              ? 'Um instante…'
              : mode === 'entrar'
                ? 'Entrar'
                : mode === 'criar'
                  ? 'Criar conta grátis'
                  : 'Enviar link de recuperação'}
          </motion.button>
        </form>

        <div className="login-links">
          {mode === 'entrar' && (
            <>
              <button type="button" onClick={() => switchMode('criar')}>
                Ainda não tem conta? Criar agora
              </button>
              <button type="button" onClick={() => switchMode('recuperar')}>
                Esqueci a senha
              </button>
            </>
          )}
          {mode !== 'entrar' && (
            <button type="button" onClick={() => switchMode('entrar')}>
              Já tenho conta — entrar
            </button>
          )}
        </div>

        <div className="login-foot">CADA USUÁRIO SÓ VÊ OS PRÓPRIOS DADOS</div>
      </motion.div>
    </div>
  )
}

/* Tela quando supabase-config.js ainda está com os placeholders. */
export function ConfigMissing() {
  return (
    <div className="login-shell">
      <LoginHero />
      <div className="login-card">
        <div className="login-eyebrow">FALTA UM PASSO</div>
        <h1 className="login-title">Conecte o Supabase.</h1>
        <p className="login-copy">
          Abra o arquivo <code>src/supabase-config.js</code> e cole a{' '}
          <strong>Project URL</strong> e a chave <strong>anon / public</strong> do seu projeto.
          Você acha os dois no painel do Supabase, em{' '}
          <strong>Project Settings &gt; API</strong>.
        </p>
        <p className="login-copy">
          A chave anon é pública e pode ir no código. Nunca cole a chave{' '}
          <strong>service_role</strong> — essa é secreta e não sai do painel.
        </p>
        <div className="login-foot">DEPOIS DE COLAR, RECARREGUE A PÁGINA</div>
      </div>
    </div>
  )
}
