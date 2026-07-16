import { BankOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';

type PublicBrandLinkProps = {
  className?: string;
  tone?: 'default' | 'inverse';
};

export function PublicBrandLink({ className, tone = 'default' }: PublicBrandLinkProps) {
  const classNames = ['public-brand', `public-brand--${tone}`, className].filter(Boolean).join(' ');

  return (
    <Link to="/" className={classNames} aria-label="Về trang chủ – Cổng an sinh xã hội cấp xã">
      <BankOutlined className="public-brand__icon" aria-hidden="true" />
      <span className="public-brand__name">Cổng an sinh xã hội cấp xã</span>
    </Link>
  );
}
