import{a as e}from"./rolldown-runtime-DoHqwKmD.js";import{W as t,c as n,l as r,n as i}from"./gameSockets-CG2BmVlh.js";import{o as a,t as o,u as s}from"./react-vendor-DG2dDPiG.js";var c=e(s()),l=``;async function u(e,t){let n=await fetch(`${l}${e}`,t);if(!n.ok)throw Error(`${t?.method??`GET`} ${e} failed: ${n.status}`);return n.json()}var d=()=>u(`/games?status=open`),f=()=>u(`/games`,{method:`POST`}),p=e=>({gameId:e.gameId,playerName:e.whitePlayer??e.blackPlayer,openColor:e.whitePlayer?`b`:`w`});function m(){let[e,t]=(0,c.useState)(null),[r,a]=(0,c.useState)(!1);return(0,c.useEffect)(()=>{let e=!0,r=()=>d().then(n=>{e&&(t(n.map(p)),a(!1))}).catch(()=>{e&&a(!0)});return r(),n.on(i.openGamesChanged,r),n.on(`connect`,r),()=>{e=!1,n.off(i.openGamesChanged,r),n.off(`connect`,r)}},[]),{games:e,error:r}}var h=o(),g=t.div`
  max-width: 480px;
  margin: 2rem auto;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
`,_=t.section`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`,v=t.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`,y=t.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
`,b=t.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  border: none;
  margin: 0;
  padding: 0;
`,x=t.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`,S=t.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid ${e=>e.theme.colors.text};
  border-radius: 4px;
`,C=t.div`
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
  overflow-wrap: anywhere;
`,w=t.span`
  font-size: 0.875rem;
  opacity: 0.75;
`,T=e=>e===`w`?`white`:`black`,E=()=>{let{games:e,error:t}=m(),n=a(),[i,o]=(0,c.useState)(``),[s,l]=(0,c.useState)(`auto`),[u,d]=(0,c.useState)(``),[p,E]=(0,c.useState)(!1),[D,O]=(0,c.useState)(!1),k=i.trim(),A=k.length>0,j=(e,t)=>n(`/games/${e}`,{state:{playerName:k,preferredColor:t}});return(0,h.jsxs)(g,{"data-testid":`open-games`,children:[(0,h.jsx)(`h2`,{children:`Open games`}),(0,h.jsxs)(v,{children:[(0,h.jsx)(`label`,{htmlFor:`open-games-player-name`,children:`Your name`}),(0,h.jsx)(`input`,{id:`open-games-player-name`,value:i,onChange:e=>o(e.target.value),placeholder:`Enter your name to play`})]}),(0,h.jsxs)(_,{"aria-labelledby":`waiting-heading`,children:[(0,h.jsx)(`h3`,{id:`waiting-heading`,children:`Players waiting`}),t&&(0,h.jsx)(`p`,{children:`Couldn't reach the server. Retrying when it's back.`}),!t&&e===null&&(0,h.jsx)(`p`,{children:`Looking for games…`}),e?.length===0&&(0,h.jsx)(`p`,{children:`Nobody is waiting right now.`}),e&&e.length>0&&(0,h.jsx)(x,{children:e.map(e=>(0,h.jsxs)(S,{children:[(0,h.jsxs)(C,{children:[(0,h.jsxs)(`span`,{children:[e.playerName,` is waiting`]}),(0,h.jsxs)(w,{children:[`you'd play `,T(e.openColor)]})]}),(0,h.jsx)(r,{variant:`contained`,disabled:!A,"aria-label":`Join ${e.playerName}`,onClick:()=>j(e.gameId,T(e.openColor)),children:`Join`})]},e.gameId))})]}),(0,h.jsxs)(_,{"aria-labelledby":`create-heading`,children:[(0,h.jsx)(`h3`,{id:`create-heading`,children:`Start a new game`}),(0,h.jsxs)(y,{onSubmit:async e=>{e.preventDefault(),E(!0),O(!1);try{let{gameId:e}=await f();j(e,s===`auto`?void 0:s)}catch{O(!0),E(!1)}},children:[(0,h.jsxs)(b,{children:[(0,h.jsx)(`legend`,{children:`Play as`}),[`white`,`black`,`auto`].map(e=>(0,h.jsxs)(`label`,{children:[(0,h.jsx)(`input`,{type:`radio`,name:`color`,value:e,checked:s===e,onChange:()=>l(e)}),e===`auto`?`Either`:e[0].toUpperCase()+e.slice(1)]},e))]}),(0,h.jsx)(r,{type:`submit`,variant:`contained`,disabled:!A||p,children:`Create game`})]}),D&&(0,h.jsx)(`p`,{children:`Couldn't create a game. Is the server running?`})]}),(0,h.jsxs)(_,{"aria-labelledby":`join-heading`,children:[(0,h.jsx)(`h3`,{id:`join-heading`,children:`Have a game id?`}),(0,h.jsxs)(y,{onSubmit:e=>{e.preventDefault();let t=u.trim();t&&j(t)},children:[(0,h.jsxs)(v,{children:[(0,h.jsx)(`label`,{htmlFor:`join-game-id`,children:`Game id`}),(0,h.jsx)(`input`,{id:`join-game-id`,value:u,onChange:e=>d(e.target.value),placeholder:`Paste a game id`})]}),(0,h.jsx)(r,{type:`submit`,disabled:!A||!u.trim(),"aria-label":`Join by id`,children:`Join`})]})]})]})};export{E as OpenGames};