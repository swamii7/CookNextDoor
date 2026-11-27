import { useState } from "react";

/** Scope changes reset navigation synchronously, before any query can use an old cursor. */
export function useCursorPage(scope: string) {
  const [state,setState]=useState<{scope:string;cursors:(string|undefined)[]}>({scope,cursors:[undefined]});
  const cursors=state.scope===scope?state.cursors:[undefined];
  if(state.scope!==scope)setState({scope,cursors});
  return {
    cursor:cursors[cursors.length-1], pageNumber:cursors.length,
    previous:()=>setState({scope,cursors:cursors.slice(0,-1)}),
    next:(cursor:string)=>setState({scope,cursors:[...cursors,cursor]}),
    reset:()=>setState({scope,cursors:[undefined]}),
  };
}
export function PageNavigation({paging,nextCursor,busy=false}:{paging:ReturnType<typeof useCursorPage>;nextCursor?:string|null;busy?:boolean}) {
  return <nav aria-label="History pages" className="flex items-center justify-center gap-4 py-4 text-sm">
    <button disabled={busy||paging.pageNumber===1} onClick={paging.previous} className="underline disabled:opacity-40">Previous</button>
    <span>Page {paging.pageNumber}</span>
    <button disabled={busy||!nextCursor} onClick={()=>nextCursor&&paging.next(nextCursor)} className="underline disabled:opacity-40">Next</button>
  </nav>;
}
