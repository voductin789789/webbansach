import { FormEvent, useEffect, useState } from 'react';
import { api } from '../../api/httpClient';
import { ApiEnvelope } from '../../api/bookApi';
import { useAuth } from '../../providers/AuthProvider';
import { displayDate } from '../../components/orders/orderTracking';
import './AdminDashboard.css';

type Role = 'ADMIN' | 'CUSTOMER';

type Account = {
  id: number;
  name: string;
  email: string;
  role: Role;
  lockedAt: string | null;
  createdAt: string;
};

export default function AdminUsers() {
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);

  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [state, setState] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  // Tải danh sách tài khoản.
  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError('');

    api.get<ApiEnvelope<Account[]>>('/admin/users', {
      params: {
        page,
        search,
        role: role || undefined,
        state: state || undefined,
      },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (controller.signal.aborted) return;

        setAccounts(data.data);
        setTotal(data.pagination?.total ?? 0);
        setPages(
          Math.max(1, data.pagination?.totalPages ?? 1)
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Không thể tải người dùng.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [page, role, search, state, version]);

  // Tìm kiếm tài khoản.
  function find(event: FormEvent) {
    event.preventDefault();

    setPage(1);
    setSearch(input.trim());
  }

  // Cấp mã khôi phục mật khẩu.
  async function recover(account: Account) {
    if (
      busy ||
      account.role !== 'CUSTOMER' ||
      account.lockedAt
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Bạn đã xác minh đúng chủ sở hữu tài khoản ${account.email} chưa?\n\n` +
      'Chỉ cấp mã khi đã xác minh danh tính khách hàng.'
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      const { data } = await api.post<
        ApiEnvelope<{
          token: string;
          expiresIn: number;
        }>
      >(`/auth/accounts/${account.id}/recovery`);

      const token = data.data.token;

      window.prompt(
        'Mã khôi phục có hiệu lực trong 15 phút.\n' +
        'Sao chép và gửi riêng cho khách hàng đã xác minh.\n' +
        'Không đăng mã này công khai.',
        token
      );

    } catch {
      // API interceptor hiển thị thông báo lỗi.
    } finally {
      setBusy(false);
    }
  }

  // Khóa, mở khóa hoặc đổi vai trò tài khoản.
  async function change(
    account: Account,
    action: 'lock' | 'role'
  ) {
    const locked = !account.lockedAt;

    const nextRole: Role =
      account.role === 'ADMIN'
        ? 'CUSTOMER'
        : 'ADMIN';

    const label =
      action === 'lock'
        ? locked
          ? 'Khóa'
          : 'Mở khóa'
        : `Đổi vai trò thành ${nextRole} cho`;

    if (
      busy ||
      !window.confirm(
        `${label} tài khoản ${account.email}?`
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      if (action === 'lock') {
        await api.patch(
          `/auth/accounts/${account.id}/lock`,
          { locked }
        );
      } else {
        await api.patch(
          `/admin/users/${account.id}/role`,
          { role: nextRole }
        );
      }

      setVersion(value => value + 1);

    } catch {
      // API interceptor hiển thị thông báo lỗi.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-dashboard">

      <div className="admin-dashboard-heading">
        <div>
          <h1>Quản lý người dùng</h1>
          <p>{total} tài khoản phù hợp</p>
        </div>
      </div>

      <section className="admin-surface">

        <form
          onSubmit={find}
          className="catalog-tools"
        >
          <label>
            Tên hoặc email

            <input
              maxLength={191}
              value={input}
              placeholder="Tìm người dùng..."
              onChange={event =>
                setInput(event.target.value)
              }
            />
          </label>

          <button type="submit">
            Tìm kiếm
          </button>

          <label>
            Vai trò

            <select
              value={role}
              onChange={event => {
                setRole(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              <option value="ADMIN">Admin</option>
              <option value="CUSTOMER">Customer</option>
            </select>
          </label>

          <label>
            Trạng thái

            <select
              value={state}
              onChange={event => {
                setState(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </label>
        </form>

        {loading ? (
          <p role="status">
            Đang tải người dùng…
          </p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : accounts.length === 0 ? (
          <p>Không có tài khoản phù hợp.</p>
        ) : (
          <div className="admin-table-scroll">

            <table className="admin-recent-table">

              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Email</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Ngày tạo</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>

                {accounts.map(account => (
                  <tr key={account.id}>

                    <td>{account.name}</td>

                    <td>{account.email}</td>

                    <td>{account.role}</td>

                    <td>
                      {account.lockedAt
                        ? 'Đã khóa'
                        : 'Hoạt động'}
                    </td>

                    <td>
                      {displayDate(account.createdAt)}
                    </td>

                    <td>

                      <button
                        type="button"
                        disabled={
                          busy ||
                          String(account.id) === String(user?.id)
                        }
                        onClick={() =>
                          void change(account, 'lock')
                        }
                      >
                        {account.lockedAt
                          ? 'Mở khóa'
                          : 'Khóa'}
                      </button>

                      {' '}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void change(account, 'role')
                        }
                      >
                        Đổi vai trò
                      </button>

                      {' '}

                      {account.role === 'CUSTOMER' && (
                        <button
                          type="button"
                          disabled={
                            busy ||
                            Boolean(account.lockedAt)
                          }
                          onClick={() =>
                            void recover(account)
                          }
                        >
                          Cấp mã khôi phục
                        </button>
                      )}

                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

        <nav
          className="pagination"
          aria-label="Phân trang người dùng"
        >
          <button
            disabled={loading || page <= 1}
            onClick={() =>
              setPage(value => value - 1)
            }
          >
            Trang trước
          </button>

          <span>
            Trang {page}/{pages}
          </span>

          <button
            disabled={loading || page >= pages}
            onClick={() =>
              setPage(value => value + 1)
            }
          >
            Trang sau
          </button>
        </nav>

      </section>

    </div>
  );
}