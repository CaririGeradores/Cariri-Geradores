import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { DadosProvider, useDados } from './lib/dados';
import { configurado } from './lib/supabase';
import Login from './pages/Login';
import TrocarSenha from './pages/TrocarSenha';
import Inicio from './pages/Inicio';
import NovaOS from './pages/NovaOS';
import Termo from './pages/Termo';
import OrdemDetalhe from './pages/OrdemDetalhe';
import Visita from './pages/Visita';
import Devolucao from './pages/Devolucao';
import Ordens from './pages/Ordens';
import Geradores from './pages/Geradores';
import GeradorForm from './pages/GeradorForm';
import Clientes from './pages/Clientes';
import ClienteForm from './pages/ClienteForm';
import Manutencao from './pages/Manutencao';
import Configuracao from './pages/Configuracao';
import Painel from './pages/Painel';
import Relatorio from './pages/Relatorio';
import Usuarios from './pages/Usuarios';
import Backup from './pages/Backup';
import Envio from './pages/Envio';
import Agenda from './pages/Agenda';
import AgendaForm from './pages/AgendaForm';

function SoDono({ children }: { children: ReactNode }) {
  const { dono } = useAuth();
  return dono ? <>{children}</> : <Navigate to="/" replace />;
}

function Rotas() {
  const { carregando } = useDados();
  const { dono } = useAuth();
  if (carregando) return <div className="carregando">Carregando…</div>;
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
      <Route path="/os/nova" element={<NovaOS />} />
      <Route path="/os/:id" element={<OrdemDetalhe />} />
      <Route path="/os/:id/termo" element={<Termo />} />
      <Route path="/os/:id/visita" element={<Visita />} />
      <Route path="/os/:id/devolucao" element={<Devolucao />} />
      <Route path="/ordens" element={<Ordens />} />
      <Route path="/geradores" element={<Geradores />} />
      <Route path="/geradores/novo" element={<GeradorForm />} />
      <Route path="/geradores/:id" element={<GeradorForm />} />
      <Route path="/clientes" element={<Clientes />} />
      <Route path="/clientes/novo" element={<ClienteForm />} />
      <Route path="/clientes/:id" element={<ClienteForm />} />
      <Route path="/manutencao" element={<Manutencao />} />
      <Route path="/configuracao" element={<Configuracao />} />
      <Route path="/agenda" element={<Agenda />} />
      <Route path="/agenda/novo" element={<AgendaForm />} />
      <Route path="/agenda/:id" element={<AgendaForm />} />
      <Route path="/envio" element={<Envio />} />
      <Route path="/painel" element={<SoDono><Painel /></SoDono>} />
      <Route path="/relatorio" element={<SoDono><Relatorio /></SoDono>} />
      <Route path="/usuarios" element={<SoDono><Usuarios /></SoDono>} />
      <Route path="/backup" element={<SoDono><Backup /></SoDono>} />
      <Route path="*" element={<Navigate to={dono ? '/painel' : '/'} replace />} />
    </Routes>
  );
}

export default function App() {
  const { sessao, perfil, carregando, sair } = useAuth();

  if (!configurado) {
    return (
      <div className="app"><div className="conteudo" style={{ paddingTop: 40 }}>
        <img src="/logo.png" alt="Cariri Geradores" style={{ height: 56, alignSelf: 'flex-start' }} />
        <div className="aviso erro">O app ainda não foi ligado ao banco de dados. Preencha o arquivo .env com os dados do Supabase (veja o LEIA-ME).</div>
      </div></div>
    );
  }
  if (carregando) return <div className="carregando">Carregando…</div>;
  if (!sessao) return <Login />;
  if (!perfil) return <div className="carregando">Preparando seu acesso…</div>;
  if (!perfil.ativo) {
    return (
      <div className="app"><div className="conteudo" style={{ paddingTop: 40 }}>
        <div className="aviso erro">Seu acesso está bloqueado. Fale com o proprietário.</div>
        <button className="botao contorno" onClick={sair}>Sair</button>
      </div></div>
    );
  }
  if (perfil.trocar_senha) return <TrocarSenha />;

  return (
    <div className="app">
      <DadosProvider dono={perfil.papel === 'proprietario'} usuarioId={perfil.id}>
        <Rotas />
      </DadosProvider>
    </div>
  );
}
