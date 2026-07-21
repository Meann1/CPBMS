import { Result, Spin } from 'antd';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import { hasPermission } from '../../shared/permissions/authorization';
import type { Permission, SystemRole } from '../../shared/types/domain';

export function ProtectedRoute({
  roles,
  children,
}: {
  roles?: SystemRole[];
  // Retained as route metadata while Phase 1 delegates real rights checks to the Backend.
  permission?: Permission;
  children?: ReactNode;
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="error-page" aria-label="Đang xác minh phiên đăng nhập">
        <Spin size="large" tip="Đang xác minh phiên đăng nhập...">
          <div style={{ minWidth: 260, minHeight: 100 }} />
        </Spin>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/403" replace />;
  }

  return children ?? <Outlet />;
}

export function PermissionBoundary({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { user } = useAuth();
  return user && hasPermission(user, permission) ? children : fallback;
}

export function QueueAccessDenied() {
  return (
    <Result
      status="403"
      title="Hồ sơ không thuộc hàng đợi của bạn"
      subTitle="Vai trò hoặc giai đoạn xử lý hiện tại không cho phép thao tác trên hồ sơ này."
    />
  );
}
