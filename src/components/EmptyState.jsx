import './EmptyState.css';

/**
 * A quiet box for "nothing here" moments: no results, no data file yet, nothing posted.
 * <EmptyState title="No results for “xyz”" action={<Button to="/">Go home</Button>}>Try a shorter word.</EmptyState>
 * Props: title, children (one line of help), action (node), icon (node), className.
 */
export function EmptyState({ title, children, action, icon, className = '' }) {
  return (
    <div className={`empty-state${className ? ` ${className}` : ''}`} role="status">
      {icon ? <div className="empty-state__icon">{icon}</div> : null}
      {title ? <p className="empty-state__title">{title}</p> : null}
      {children ? <div className="empty-state__text">{children}</div> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
