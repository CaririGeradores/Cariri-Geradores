import { useDados } from '../lib/dados';
import { data, num } from '../lib/format';
import { baixarArquivo, paraCsv } from '../lib/servicos';
import { TopoVoltar } from '../components/ui';

export default function Backup() {
  const { db } = useDados();
  const fotosMb = db.fotos.length * 0.22;
  const usoPct = Math.min(100, (fotosMb / 1024) * 100);

  function baixarTudo() {
    const nome = `backup-cariri-${new Date().toISOString().slice(0, 10)}`;
    baixarArquivo(`${nome}.json`, new Blob([JSON.stringify({ gerado_em: new Date().toISOString(), ...db }, null, 1)], { type: 'application/json' }));
  }
  function baixarPlanilha(tabela: 'ordens' | 'clientes' | 'geradores' | 'visitas' | 'manutencoes') {
    baixarArquivo(`${tabela}.csv`, new Blob([paraCsv(db[tabela] as unknown as Record<string, unknown>[])], { type: 'text/csv;charset=utf-8' }));
  }

  return (
    <>
      <TopoVoltar titulo="Backup e segurança" sub="Seus dados ficam na nuvem, não no celular" voltar="/painel" />
      <div className="conteudo" style={{ gap: 24 }}>
        <section className="cartao verde pilha-12">
          <b style={{ fontSize: 17, color: 'var(--verde)' }}>Tudo salvo na nuvem</b>
          <span style={{ fontSize: 13, color: 'var(--suave2)', lineHeight: 1.5 }}>Perdeu ou trocou de celular? Entre com seu login em outro aparelho e está tudo lá.</span>
          <div className="grade-2">
            {[['clientes', db.clientes.length], ['geradores', db.geradores.length], ['ordens de serviço', db.ordens.length], ['fotos e termos', db.fotos.length + db.ordens.filter((o) => o.termo_assinatura_path).length]].map(([r, n]) => (
              <div key={r as string} style={{ background: 'rgba(0,0,0,.25)', borderRadius: 12, padding: '10px 12px' }}>
                <b style={{ fontSize: 18 }}>{num(n as number)}</b><br /><span className="pequeno suave">{r}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="pilha">
          <span className="rotulo-secao">Backup automático</span>
          <div className="lista">
            <div className="pilha" style={{ gap: 2 }}>
              <b style={{ fontSize: 14 }}>Cópia diária, de madrugada</b>
              <span className="pequeno suave">Uma cópia completa do banco é feita todo dia às 2h e guardada por 30 dias, de graça. (Configurado na instalação, veja o LEIA-ME.)</span>
            </div>
            <div className="pilha" style={{ gap: 2 }}>
              <b style={{ fontSize: 14 }}>Espaço para fotos</b>
              <span className="barra" style={{ margin: '6px 0' }}><span style={{ width: `${usoPct}%`, background: usoPct > 80 ? 'var(--laranja)' : 'var(--verde)' }} /></span>
              <span className="pequeno suave">Cerca de {num(fotosMb)} MB de 1 GB grátis ({num(usoPct, 1)}%). As fotos são reduzidas antes de subir.</span>
            </div>
          </div>
        </section>

        <section className="pilha">
          <span className="rotulo-secao">Baixar seus dados agora</span>
          <button className="botao contorno amarelo" onClick={baixarTudo}>Backup completo (arquivo .json)</button>
          <div className="grade-2">
            {(['ordens', 'clientes', 'geradores', 'manutencoes'] as const).map((t) => (
              <button key={t} className="botao contorno pequeno" onClick={() => baixarPlanilha(t)}>Planilha de {t === 'manutencoes' ? 'manutenções' : t}</button>
            ))}
          </div>
          <span className="pequeno suave">As planilhas abrem no Excel ou no Google Planilhas. Guarde no seu Google Drive para ter mais uma cópia.</span>
        </section>

        <section className="pilha">
          <span className="rotulo-secao">Celular perdido?</span>
          <div className="aviso info">Em <b>Usuários e permissões</b>, toque em <b>Bloquear</b> no nome da pessoa. Ela perde o acesso na hora, em qualquer aparelho. Depois gere uma senha nova e libere de novo.</div>
          <span className="pequeno suave">Última atualização desta tela: {data(new Date().toISOString(), true)}</span>
        </section>
      </div>
    </>
  );
}
