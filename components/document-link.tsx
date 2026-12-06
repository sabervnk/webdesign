import type {ComponentProps} from 'react';

// Authentication and preview links can require a fresh document request.
export function DocumentLink(props: ComponentProps<'a'>) {
 return <a {...props}/>;
}
