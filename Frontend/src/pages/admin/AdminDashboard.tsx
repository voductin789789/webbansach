import React, {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {BookOpen, Layers3, ShoppingBag, Wallet, ArrowUpRight, PackageCheck, Clock3, Truck, RefreshCw} from 'lucide-react';
import {api} from '../../api/httpClient';
import {formatLedgerVND, formatOrderVND} from '../../types/formatVND';
import {ApiEnvelope} from '../../api/bookApi';
import {labels,validStatus,displayDate} from '../../components/orders/orderTracking';
import './AdminDashboard.css';
interface Order {id:number;orderCode:string;orderStatus:string;totalPrice:number;totalPriceExact?:string|null;createdAt?:string;recipientName?:string}
interface Stats {
 books:number; categories:number; orders:number; users:number; stock:number;
 deliveredValue:string; collectedRevenue:string; historicalPaidValue:string;
 orderStatuses:Record<'PENDING'|'PROCESSING'|'SHIPPED'|'DELIVERED'|'CANCELLED',number>;
 codStatuses:Record<'PAID'|'UNPAID'|'FAILED',number>;
 recent:Order[];
}
const initial:Stats = {
 books:0,categories:0,orders:0,users:0,stock:0,deliveredValue:'0',collectedRevenue:'0',historicalPaidValue:'0',
 orderStatuses:{PENDING:0,PROCESSING:0,SHIPPED:0,DELIVERED:0,CANCELLED:0},
 codStatuses:{PAID:0,UNPAID:0,FAILED:0},recent:[],
};
export default function AdminDashboard(){
 const [data,setData]=useState<Stats>(initial),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const orders = data.recent;
 async function load(){setLoading(true);setError('');try{
  const {data:response}=await api.get<ApiEnvelope<Stats>>('/admin/dashboard');
  setData(response.data);
 }catch{setError('Không thể tải thống kê. Hãy kiểm tra Backend, MySQL và phiên Admin.')}finally{setLoading(false)}}
 useEffect(()=>{void load()},[]);
 const kpis=[{name:'Tổng đầu sách',value:data.books.toLocaleString('vi-VN'),icon:BookOpen,tone:'navy',href:'/admin/books'},{name:'Danh mục',value:String(data.categories),icon:Layers3,tone:'blue',href:'/admin/categories'},{name:'Tổng đơn hàng',value:data.orders.toLocaleString('vi-VN'),icon:ShoppingBag,tone:'orange',href:'/admin/orders'},{name:'COD đã thực thu',value:formatLedgerVND(data.collectedRevenue),icon:Wallet,tone:'green',href:'/admin/orders'}];
 return <div className="admin-dashboard">
  <div className="admin-dashboard-heading"><div><span className="admin-eyebrow">BOOKSTORE / QUẢN TRỊ</span><h1>Tổng quan cửa hàng</h1><p>Theo dõi hoạt động và quản lý công việc trong ngày.</p></div><button type="button" className="admin-refresh" onClick={()=>void load()} disabled={loading}><RefreshCw size={16}/>{loading?'Đang tải...':'Làm mới'}</button></div>
  {error&&<div className="admin-error" role="alert">{error}</div>}
  <div className="admin-kpi-grid">{kpis.map(({name,value,icon:Icon,tone,href})=><Link className="admin-kpi" to={href} key={name}><div className={`admin-kpi-icon ${tone}`}><Icon size={23}/></div><span className="admin-kpi-name">{name}</span><strong>{loading?'…':value}</strong><span className="admin-kpi-foot">Xem chi tiết <ArrowUpRight size={15}/></span></Link>)}</div>
  <div className="admin-dashboard-columns"><section className="admin-surface"><div className="admin-section-heading"><div><h2>Đơn hàng gần đây</h2><p>Trạng thái được đồng bộ từ cơ sở dữ liệu</p></div><Link to="/admin/orders">Xem tất cả <ArrowUpRight size={16}/></Link></div><div className="admin-table-scroll"><table className="admin-recent-table"><thead><tr><th>Mã đơn hàng</th><th>Ngày đặt</th><th>Trạng thái</th><th className="align-right">Giá trị</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td><Link to="/admin/orders" title={o.orderCode}>{o.orderCode.length>21?o.orderCode.slice(0,18)+'…':o.orderCode}</Link></td><td>{displayDate(o.createdAt)}</td><td><span className={`admin-status-pill status-${o.orderStatus.toLowerCase()}`}>{validStatus(o.orderStatus)?labels[o.orderStatus]:o.orderStatus}</span></td><td className="align-right">{formatOrderVND(o.totalPrice,o.totalPriceExact)}</td></tr>)}{!loading&&!orders.length&&<tr><td colSpan={4} className="admin-empty">Chưa có đơn hàng nào trong hệ thống.</td></tr>}</tbody></table></div></section>
  <aside className="admin-side-stack"><section className="admin-surface admin-workbox"><h2>Cần xử lý</h2><p className="admin-subtitle">Số đơn theo trạng thái trên toàn hệ thống</p><Link to="/admin/orders"><span className="admin-work-icon amber"><Clock3 size={20}/></span><span>Chờ xác nhận</span><strong>{data.orderStatuses.PENDING}</strong></Link><Link to="/admin/orders"><span className="admin-work-icon blue"><PackageCheck size={20}/></span><span>Đang chuẩn bị</span><strong>{data.orderStatuses.PROCESSING}</strong></Link><Link to="/admin/orders"><span className="admin-work-icon mint"><Truck size={20}/></span><span>Đang giao hàng</span><strong>{data.orderStatuses.SHIPPED}</strong></Link></section><section className="admin-helpbox"><strong>Quản lý cửa hàng thuận tiện hơn</strong><p>Cập nhật sách, tồn kho và xử lý đơn hàng ngay trong bảng quản trị.</p><Link to="/admin/books">Quản lý sách <ArrowUpRight size={15}/></Link></section></aside></div>
  <section className="admin-surface admin-workbox">
    <h2>Giao hàng và thanh toán</h2>
    <dl>
      <dt>Đã giao</dt><dd>{data.orderStatuses.DELIVERED}</dd>
      <dt>Đã hủy</dt><dd>{data.orderStatuses.CANCELLED}</dd>
      <dt>Giá trị đơn đã giao</dt><dd>{formatLedgerVND(data.deliveredValue)}</dd>
      <dt>COD đã thanh toán</dt><dd>{data.codStatuses.PAID}</dd>
      <dt>COD chưa thanh toán</dt><dd>{data.codStatuses.UNPAID}</dd>
      <dt>COD thanh toán thất bại</dt><dd>{data.codStatuses.FAILED}</dd>
      <dt>Giá trị PAID lịch sử thiếu xác nhận thu COD</dt><dd>{formatLedgerVND(data.historicalPaidValue)}</dd>
      <dt>Số cuốn tồn kho</dt><dd>{data.stock}</dd>
      <dt>Người dùng</dt><dd>{data.users}</dd>
    </dl>
  </section>
 </div>
}
