import React,{useState} from 'react';
import {Link,NavLink,Outlet,useNavigate} from 'react-router-dom';
import {useAuth} from '../../providers/AuthProvider';
import {LayoutDashboard,FolderTree,BookOpen,ShoppingBag,ArrowLeft,LogOut,Menu,X,ShieldCheck,ChevronRight,Users,Settings,Package,Star,Mail,Ticket,FileSpreadsheet} from 'lucide-react';
import './AdminLayout.css';
const navItems=[
  {label:'Voucher',path:'/admin/vouchers',icon:Ticket},
  {label:'Báo cáo',path:'/admin/reports',icon:FileSpreadsheet},
  ...(import.meta.env.DEV ? [{label:'Hộp thư mô phỏng',path:'/admin/dev-mail',icon:Mail}] : []),
  {label:'Kho sách',path:'/admin/inventory',icon:Package},
  {label:'Đánh giá',path:'/admin/reviews',icon:Star},
  {label:'Liên hệ',path:'/admin/contacts',icon:Mail},
  {label:'Tổng quan',path:'/admin/dashboard',icon:LayoutDashboard},
  {label:'Quản lý sách',path:'/admin/books',icon:BookOpen},
  {label:'Danh mục sách',path:'/admin/categories',icon:FolderTree},
  {label:'Đơn hàng',path:'/admin/orders',icon:ShoppingBag},
  {label:'Người dùng',path:'/admin/users',icon:Users},
  {label:'Cài đặt',path:'/admin/settings',icon:Settings},
];
export default function AdminLayout(){const {user,logout}=useAuth();const [open,setOpen]=useState(false);const navigate=useNavigate();async function exit(){if(await logout())navigate('/login')}
 return <div className="admin-frame"><aside className={`admin-nav ${open?'open':''}`}><div className="admin-brand"><div className="admin-brand-mark"><BookOpen size={24}/></div><div><strong>BOOK<span>STORE</span></strong><small>TRANG QUẢN TRỊ</small></div><button className="admin-nav-close" onClick={()=>setOpen(false)} aria-label="Đóng menu"><X size={21}/></button></div><div className="admin-nav-body"><p className="admin-nav-caption">QUẢN LÝ CỬA HÀNG</p>{navItems.map(({label,path,icon:Icon})=><NavLink onClick={()=>setOpen(false)} className={({isActive})=>`admin-nav-item ${isActive?'active':''}`} key={path} to={path}><Icon size={19}/><span>{label}</span><ChevronRight className="admin-nav-chevron" size={15}/></NavLink>)}</div><div className="admin-nav-footer"><Link to="/" className="admin-store-link"><ArrowLeft size={17}/> Về trang bán sách</Link><button onClick={exit}><LogOut size={17}/> Đăng xuất</button></div></aside>
 {open&&<button className="admin-nav-overlay" onClick={()=>setOpen(false)} aria-label="Đóng menu"/>}
 <div className="admin-main"><header className="admin-topbar"><div className="admin-topbar-left"><button className="admin-menu-toggle" onClick={()=>setOpen(true)} aria-label="Mở menu"><Menu size={22}/></button><div><strong>Hệ thống quản trị BookStore</strong><span>Quản lý sách và đơn hàng của cửa hàng</span></div></div><div className="admin-user-pill"><span className="admin-user-avatar">{user?.name?.charAt(0).toUpperCase()||'A'}</span><div><strong>{user?.name||'Quản trị viên'}</strong><small><ShieldCheck size={12}/> Quản trị viên</small></div></div></header><main className="admin-main-content"><Outlet/></main></div></div>
}
