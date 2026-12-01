import './Kicker.css';

/**
 * NatGeo-style eyebrow: 12px, uppercase, 0.2em tracking, weight 700, with a teal bar.
 * <Kicker>Latest news</Kicker>   (write natural case; CSS uppercases it)
 * Props: as ('p'), bar (true), tone ('default' | 'on-dark'), id, className.
 */
export function Kicker({ as: Tag = 'p', bar = true, tone = 'default', className = '', children, ...rest }) {
  const cls = ['kicker', bar ? 'kicker--bar' : '', tone === 'on-dark' ? 'kicker--on-dark' : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <Tag className={cls} {...rest}>
      {children}
    </Tag>
  );
}

export default Kicker;
