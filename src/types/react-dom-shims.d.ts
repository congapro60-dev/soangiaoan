declare module 'react-dom/client' {
  export const createRoot: any;
}

declare module 'react-dom' {
  export const flushSync: any;
  export const createPortal: (children: import('react').ReactNode, container: Element) => import('react').ReactPortal;
}
