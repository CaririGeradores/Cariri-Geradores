import { get, set } from 'idb-keyval';
import { useDados } from '../lib/dados';
import { useAuth } from '../lib/auth';
import { data } from '../lib/format';
import { Icone, TopoVoltar } from '../components/ui';

export default function Envio() {
  const { online, fila, sincronizar, ultimaSinc, recarregar } = useDados();
  const { perfil } = useAuth();
  const pend = fila.length;

  async function descartar(id: string) {
    if (!confirm('Descartar este registro? Ele não será enviado.')) return;
    const chave = `fila:${perfil!.id}`;
    const atual = ((await get(chave)) as typeof fila) ?? [];
    await set(chave, atual.filter((x) => x.id !== id));
    window.location.reload();
  }

  const titulo = !online ? 'Sem internet' : pend ? 'Enviando…' : 'Tudo enviado';
  const cor = !online || pend ? 'var(--amarelo)' : 'var(--verde)';

  return (
    <>
      <TopoVoltar titulo="Envio dos registros" sub="Tudo fica salvo no celular primeiro" />
      <div className="conteudo" style={{ gap: 22 }}>
        <section className={`cartao ${!online || pend ? 'amarelo' : 'verde'} linha`} style={{ gap: 14, padding: 18 }} aria-live="polite">
          <span style={{ flex: 'none', width: 52, height: 52, borderRadius: 16, background: cor, color: 'var(--fundo)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {!online ? Icone.semSinal : Icone.ok}
          </span>
          <span className="pilha" style={{ gap: 3 }}>
            <b style={{ fontSize: 17, color: cor }}>{titulo}</b>
            <span style={{ fontSize: 13, color: 'var(--suave2)', lineHeight: 1.45 }}>
              {!online ? `Pode continuar trabalhando. ${pend ? `${pend} registro${pend > 1 ? 's estão salvos' : ' está salvo'} e ${pend > 1 ? 'vão' : 'vai'} sozinho${pend > 1 ? 's' : ''} quando o sinal voltar.` : ''}`
                : pend ? 'Mandando o que ficou guardado no celular.' : `Os registros já chegaram${ultimaSinc ? `. Último envio ${data(ultimaSinc, true)}` : ''}.`}
            </span>
          </span>
        </section>

        <section className="pilha">
          <div className="entre"><h2>Aguardando envio</h2><span className="pequeno suave">{pend ? `${pend} no celular` : 'nenhum'}</span></div>
          {fila.length > 0 && (
            <div className="lista">
              {fila.map((f) => (
                <div key={f.id} className="entre">
                  <span className="pilha" style={{ gap: 2, minWidth: 0 }}>
                    <b style={{ fontSize: 14 }}>{f.descricao}</b>
                    <span className="pequeno" style={{ color: f.erro ? 'var(--laranja)' : 'var(--suave)' }}>{f.erro ? `Erro: ${f.erro}` : data(f.criado_em, true)}</span>
                  </span>
                  {f.erro ? <button className="botao contorno laranja pequeno" onClick={() => descartar(f.id)}>Descartar</button>
                    : <span className="etiqueta" style={{ color: 'var(--amarelo)' }}>No celular</span>}
                </div>
              ))}
            </div>
          )}
        </section>

        <button className="botao grande" disabled={!online} onClick={async () => { await sincronizar(); await recarregar(); }}>{online ? 'Tentar enviar agora' : 'Aguardando sinal…'}</button>

        <section className="pilha">
          <h2>Como funciona</h2>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.5, color: 'var(--suave2)' }}>
            <li>Na obra sem sinal, use o app normalmente: OS, visita, fotos, assinatura.</li>
            <li>Tudo é guardado no celular com data e hora de quando foi feito.</li>
            <li>Quando o sinal volta, o app envia sozinho. Não precisa fazer nada.</li>
            <li>Importante: não saia da conta nem apague os dados do navegador com registros pendentes.</li>
          </ol>
        </section>
      </div>
    </>
  );
}
