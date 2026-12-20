import { NavLink } from 'react-router'
import { IconCard, IconChart, IconHome, IconList, IconPlus } from './Icons'

export function TabBar() {
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '')
  return (
    <div className="tabbar">
      <nav aria-label="Principal">
        <NavLink to="/" end className={cls}><IconHome />Inicio</NavLink>
        <NavLink to="/movimientos" className={cls}><IconList />Movimientos</NavLink>
        <NavLink to="/agregar" className={cls}><span className="plus"><IconPlus size={18} stroke={3} /></span>Agregar</NavLink>
        <NavLink to="/presupuesto" className={cls}><IconChart />Presupuesto</NavLink>
        <NavLink to="/tarjetas" className={cls}><IconCard />Tarjetas</NavLink>
      </nav>
    </div>
  )
}
