import { Navigate, Outlet, Route, Routes } from 'react-router'
import { Loading } from './components/States'
import { TabBar } from './components/TabBar'
import { useMe } from './lib/queries'
import Add from './pages/Add'
import Budget from './pages/Budget'
import BudgetEdit from './pages/BudgetEdit'
import CardDetail from './pages/CardDetail'
import CardForm from './pages/CardForm'
import Cards from './pages/Cards'
import Categories from './pages/Categories'
import Home from './pages/Home'
import Login from './pages/Login'
import Movements from './pages/Movements'
import Settings from './pages/Settings'

/** Pantallas con sesión: si no hay sesión, al login. */
function Private({ tabs = true }: { tabs?: boolean }) {
  const me = useMe()
  if (me.isLoading) return <Loading />
  if (me.isError) return <Navigate to="/entrar" replace />
  return (
    <div className="app">
      <Outlet />
      {tabs && <TabBar />}
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<Login />} />
      <Route element={<Private />}>
        <Route path="/" element={<Home />} />
        <Route path="/movimientos" element={<Movements />} />
        <Route path="/presupuesto" element={<Budget />} />
        <Route path="/tarjetas" element={<Cards />} />
        <Route path="/tarjetas/:id" element={<CardDetail />} />
        <Route path="/ajustes" element={<Settings />} />
      </Route>
      <Route element={<Private tabs={false} />}>
        <Route path="/ajustes/categorias" element={<Categories />} />
        <Route path="/agregar" element={<Add />} />
        <Route path="/presupuesto/editar/:id?" element={<BudgetEdit />} />
        <Route path="/tarjetas/nueva" element={<CardForm />} />
        <Route path="/tarjetas/:id/editar" element={<CardForm />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
