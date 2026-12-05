import type {ComponentProps} from 'react';
import {Search} from 'lucide-react';

export function SearchInput(props:Omit<ComponentProps<'input'>,'type'>){
 return <span className="icon-search-input">
  <Search size={16} aria-hidden="true"/>
  <input {...props} type="search"/>
 </span>;
}
