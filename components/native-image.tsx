import type {ComponentProps} from 'react';

// Images are served as prebuilt assets, user media, or browser-local URLs.
// Native loading works both on the main site and in the static demo.
export function NativeImage({alt,...props}: ComponentProps<'img'> & {alt:string}) {
 // eslint-disable-next-line @next/next/no-img-element -- This shared component uses the original image URL.
 return <img {...props} alt={alt}/>;
}
