import { Button, Result } from 'antd';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { landingRoutes } from '../../shared/permissions/authorization';

export function UnauthorizedPage() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  return (
    <div className="error-page">
      <Result
        status="warning"
        title="Bạn chưa đăng nhập"
        subTitle="Vui lòng đăng nhập để tiếp tục truy cập nội dung được bảo vệ."
        extra={
          <Link to="/auth/login" state={{ from }}>
            <Button type="primary">Đăng nhập</Button>
          </Link>
        }
      />
    </div>
  );
}

export function ForbiddenPage() {
  const { user } = useAuth();
  return (
    <div className="error-page">
      <Result
        status="403"
        title="Bạn không có quyền thực hiện thao tác này."
        subTitle="Quyền truy cập, vai trò hoặc giai đoạn xử lý hiện tại không phù hợp."
        extra={
          <Link to={user ? landingRoutes[user.role] : '/auth/login'}>
            <Button type="primary">Về trang tổng quan</Button>
          </Link>
        }
      />
    </div>
  );
}

export function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="error-page">
      <Result
        status="404"
        title="Không tìm thấy trang"
        subTitle="Đường dẫn không tồn tại hoặc đã được thay đổi."
        extra={
          <Link to={user ? landingRoutes[user.role] : '/'}>
            <Button type="primary">Quay về trang chính</Button>
          </Link>
        }
      />
    </div>
  );
}
