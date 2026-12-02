import React,{useEffect,useState} from 'react';
import {isAxiosError} from 'axios';
import {api} from '../../api/httpClient';import {fetchBooks, type ApiEnvelope, type BackendBook, type BookGalleryData} from '../../api/bookApi';import type {Book} from '../../types';import {formatVND} from '../../types/formatVND';import {toast} from '../../components/ui/Toast';
import AdminBookGallery from './AdminBookGallery';
type Category={id:number;name:string};
const empty={title:'',author:'',price:0,stock:'0',categoryId:0,description:'',coverImage:'',isbn:'',isActive:true};
type BookForm=typeof empty;
type EditSnapshot={id:number; initial:BookForm; stockVersion:number; gallery:BookGalleryData};
type EditableBook=BackendBook & {stockVersion:number};

export default function AdminBooks(){const [books,setBooks]=useState<Book[]>([]),[categories,setCategories]=useState<Category[]>([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[loading,setLoading]=useState(false),[editing,setEditing]=useState<EditSnapshot|null>(null),[form,setForm]=useState(empty),[show,setShow]=useState(false);
 const [busy,setBusy]=useState(false);
 const [coverFile,setCoverFile]=useState<File|null>(null);
 const [stockConflict,setStockConflict]=useState(false);
 const load=async()=>{setLoading(true);try{const x=await fetchBooks({page,limit:12},true);setBooks(x.books);setPages(x.pagination?.totalPages||1)}catch{toast.error('Không thể tải danh sách sách')}finally{setLoading(false)}};
 useEffect(()=>{load()},[page]);useEffect(()=>{api.get('/categories/admin').then(r=>setCategories(r.data.data)).catch(()=>{})},[]);
 const add=()=>{setEditing(null);setForm(empty);setCoverFile(null);setStockConflict(false);setShow(true)};
 const change=(key:keyof BookForm,value:string)=>setForm(f=>({...f,[key]:key==='price'||key==='categoryId'?Number(value):value}));

 const startEdit=async(id:string)=>{
   setBusy(true);
   try {
     const {data:{data:book}}=await api.get<ApiEnvelope<EditableBook>>(`/books/admin/${id}`);
     const initial={
       title:book.title,author:book.author,price:book.price,stock:String(book.stock),
       categoryId:book.categoryId,description:book.description??'',coverImage:book.coverImage??'',
       isbn:book.isbn??'',isActive:book.isActive??true,
     };
     setEditing({id:book.id,initial,stockVersion:book.stockVersion,gallery:{coverImage:book.coverImage??null,images:book.images??[]}});
     setForm(initial);
     setCoverFile(null);
     setStockConflict(false);
     setShow(true);
   } catch { toast.error('Không thể tải chi tiết sách'); }
   finally { setBusy(false); }
 };

 const reloadStock=async()=>{
   if(!editing || busy)return;
   setBusy(true);
   try {
     const {data:{data:book}}=await api.get<ApiEnvelope<EditableBook>>(`/books/admin/${editing.id}`);
     const stock=String(book.stock);
     setEditing({...editing,initial:{...editing.initial,stock},stockVersion:book.stockVersion});
     setForm(current=>({...current,stock}));
     setStockConflict(false);
   } catch { toast.error('Không thể tải tồn kho mới'); }
   finally { setBusy(false); }
 };

 const save=async(e:React.FormEvent)=>{
   e.preventDefault();
   if(busy)return;

   const values={...form,stock:Number(form.stock)};
   setBusy(true);
   try {
     let changes: Record<string, string | number | boolean> = values;
     if(editing){
       const initial={...editing.initial,stock:Number(editing.initial.stock)};
       changes=Object.fromEntries(
         (Object.keys(values) as (keyof typeof values)[])
           .filter(key=>values[key]!==initial[key])
           .map(key=>[key,values[key]]),
       );
       if(Object.keys(changes).length===0 && !coverFile){
         setShow(false);
         return;
       }
       if ('stock' in changes) changes.stockVersion = editing.stockVersion;
     }
     let body: FormData | typeof changes = changes;
     if (coverFile) {
       const multipart = new FormData();
       for (const [key, value] of Object.entries(changes)) {
         if (key !== 'coverImage') multipart.append(key, String(value));
       }
       multipart.append('coverImage', coverFile);
       body = multipart;
     }
     await api.request({
       method: editing ? 'put' : 'post',
       url: editing ? `/books/${editing.id}` : '/books',
       data: body,
       headers: coverFile ? { 'Content-Type': 'multipart/form-data' } : undefined,
     });
     setShow(false);
     await load();
     toast.success('Đã lưu sách');
   } catch(error) {
     if(isAxiosError<{code?:string}>(error)&&error.response?.data?.code==='STOCK_CONFLICT') setStockConflict(true);
     else toast.error('Không thể lưu sách');
   } finally { setBusy(false); }
 };
 const remove=async(b:Book)=>{if(!window.confirm(`Xóa sách "${b.title}"?`))return;try{await api.delete(`/books/${b.id}`);await load();toast.success('Đã xóa sách')}catch{toast.error('Không thể xóa sách (có thể đã phát sinh đơn hàng)')}};
 return <div style={{padding:20}}><h1>Quản lý sách</h1><button disabled={busy} onClick={add}>Thêm sách mới</button>
 {show&&<form onSubmit={save} style={{border:'1px solid #ddd',padding:16,display:'grid',gap:8,maxWidth:550,marginTop:16}}>
 <h2>{editing?'Sửa sách':'Thêm sách'}</h2>
 <label>Tên sách <input required value={form.title} onChange={e=>change('title',e.target.value)}/></label>
 <label>Tác giả (nhập đúng theo thông tin trên bìa sách thật) <input required value={form.author} onChange={e=>change('author',e.target.value)}/><small style={{display:"block",color:"#64748b"}}>Ảnh bìa SVG trong dự án chỉ là minh họa. Cần điền tác giả thật đã xác minh.</small></label>
 <label>Giá <input required type="number" min="0.001" step="0.001" max="4000000000000" value={form.price} onChange={e=>change('price',e.target.value)}/></label>
 <label>Tồn kho <input required disabled={busy} type="number" min="0" max="2147483647" step="1" value={form.stock} onChange={e=>change('stock',e.target.value)}/></label>
 {stockConflict&&<div role="alert">Tồn kho đã thay đổi. Tải số lượng mới rồi nhập lại mức tồn kho muốn lưu. <button type="button" disabled={busy} onClick={reloadStock}>Tải tồn kho mới</button></div>}
 <label>Danh mục <select required value={form.categoryId} onChange={e=>change('categoryId',e.target.value)}><option value={0}>Chọn danh mục</option>{categories.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
 <label>Ảnh bìa (URL) <input disabled={Boolean(coverFile)} value={form.coverImage} onChange={e=>change('coverImage',e.target.value)}/></label>
 <label>Tải ảnh bìa <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>setCoverFile(e.target.files?.[0] ?? null)}/></label>
 <label>ISBN <input value={form.isbn} onChange={e=>change('isbn',e.target.value)}/></label>
 <label><input type="checkbox" checked={form.isActive} onChange={e=>setForm(current=>({...current,isActive:e.target.checked}))}/> Hiển thị sách</label>
 <label>Mô tả <textarea value={form.description} onChange={e=>change('description',e.target.value)}/></label>
 <div><button type="submit" disabled={busy}>Lưu</button> <button type="button" disabled={busy} onClick={()=>setShow(false)}>Hủy</button></div></form>}
 {show&&editing&&<AdminBookGallery key={editing.id} bookId={editing.id} gallery={editing.gallery} onUpdate={gallery=>{
   const coverImage=gallery.coverImage??'';
   setForm(current=>current.coverImage===editing.initial.coverImage?{...current,coverImage}:current);
   setEditing(current=>current&&({...current,gallery,initial:{...current.initial,coverImage}}));
 }}/>}
 {loading?<p>Đang tải...</p>:<div style={{overflowX:'auto'}}><table style={{width:'100%',marginTop:20,textAlign:'left'}}><thead><tr><th>Tên sách</th><th>Tác giả</th><th>Giá</th><th>Kho</th><th>Thao tác</th></tr></thead><tbody>{books.map(b=><tr key={b.id}><td>{b.title}</td><td>{b.author && b.author !== "Đang cập nhật" ? b.author : <span style={{color:"#a16207"}}>Chưa xác minh — nhấn Sửa</span>}</td><td>{formatVND(b.price)}</td><td>{b.stock}</td><td><button disabled={busy} onClick={()=>startEdit(b.id)}>Sửa</button> <button onClick={()=>remove(b)}>Xóa</button></td></tr>)}</tbody></table></div>}
 <p><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Trước</button> {page}/{pages} <button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Sau</button></p></div>;
}
