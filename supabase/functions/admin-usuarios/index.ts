// Função do servidor que só o proprietário pode chamar.
// Cria login de operador, gera senha provisória e bloqueia/desbloqueia acesso.
// Publicar: supabase functions deploy admin-usuarios
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DOMINIO_LOGIN = 'cariri.app';

function resposta(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

function senhaProvisoria() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(n).padStart(6, '0');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: quem } = await admin.auth.getUser(token);
  if (!quem?.user) return resposta({ erro: 'Não autenticado' }, 401);

  const { data: perfil } = await admin.from('profiles').select('papel, ativo').eq('id', quem.user.id).single();
  if (!perfil || perfil.papel !== 'proprietario' || !perfil.ativo) {
    return resposta({ erro: 'Só o proprietário pode fazer isso' }, 403);
  }

  const body = await req.json().catch(() => ({}));
  const acao = body.acao as string;

  try {
    if (acao === 'criar') {
      const celular = String(body.celular || '').replace(/\D/g, '');
      if (celular.length < 10) return resposta({ erro: 'Celular inválido' }, 400);
      const senha = body.senha || senhaProvisoria();
      const { data, error } = await admin.auth.admin.createUser({
        email: `${celular}@${DOMINIO_LOGIN}`,
        password: senha,
        email_confirm: true,
        user_metadata: { nome: body.nome, celular },
      });
      if (error) throw error;
      await admin.from('profiles').update({
        nome: body.nome,
        celular,
        papel: body.papel === 'proprietario' ? 'proprietario' : 'operador',
        permissoes: body.permissoes ?? undefined,
        trocar_senha: true,
      }).eq('id', data.user.id);
      return resposta({ ok: true, senha });
    }

    if (acao === 'redefinir') {
      const senha = senhaProvisoria();
      const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: senha });
      if (error) throw error;
      await admin.from('profiles').update({ trocar_senha: true }).eq('id', body.user_id);
      return resposta({ ok: true, senha });
    }

    if (acao === 'bloquear' || acao === 'desbloquear') {
      if (body.user_id === quem.user.id) return resposta({ erro: 'Você não pode bloquear a si mesmo' }, 400);
      const bloquear = acao === 'bloquear';
      const { error } = await admin.auth.admin.updateUserById(body.user_id, {
        ban_duration: bloquear ? '876000h' : 'none',
      });
      if (error) throw error;
      await admin.from('profiles').update({ ativo: !bloquear }).eq('id', body.user_id);
      return resposta({ ok: true });
    }

    return resposta({ erro: 'Ação desconhecida' }, 400);
  } catch (e) {
    return resposta({ erro: (e as Error).message }, 400);
  }
});
