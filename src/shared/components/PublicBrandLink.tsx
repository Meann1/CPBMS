import { BankOutlined, LeftOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';

type PublicBrandLinkProps = {
  className?: string;
  reloadDocument?: boolean;
  showBackIcon?: boolean;
  tone?: 'default' | 'inverse';
};

export function PublicBrandLink({
  className,
  reloadDocument = false,
  showBackIcon = false,
  tone = 'default',
}: PublicBrandLinkProps) {
  const classNames = ['public-brand', `public-brand--${tone}`, className].filter(Boolean).join(' ');

  return (
    <Link
      to="/"
      className={classNames}
      aria-label="Về trang chủ – Cổng an sinh xã hội cấp xã"
      reloadDocument={reloadDocument}
    >
      {showBackIcon ? (
        <LeftOutlined className="public-brand__back-icon" aria-hidden="true" />
      ) : null}
      <BankOutlined className="public-brand__icon" aria-hidden="true" />
      <span className="public-brand__name">Cổng an sinh xã hội cấp xã</span>
    </Link>
  );
}
