import{a as e}from"./rolldown-runtime-DoHqwKmD.js";import{W as t,c as n,n as r,s as i}from"./gameSockets-CwrrI09d.js";import{o as a,t as o,u as s}from"./react-vendor-DG2dDPiG.js";import{r as c,t as l}from"./index-C1SxNeYr.js";var u=e(s()),d=``;async function f(e,t){let n=await fetch(`${d}${e}`,t);if(!n.ok)throw Error(`${t?.method??`GET`} ${e} failed: ${n.status}`);return n.json()}var p=()=>f(`/games?status=open`),m=()=>f(`/games`,{method:`POST`}),h=e=>({gameId:e.gameId,playerName:e.whitePlayer??e.blackPlayer,openColor:e.whitePlayer?`b`:`w`});function g(){let[e,t]=(0,u.useState)(null),[n,a]=(0,u.useState)(!1);return(0,u.useEffect)(()=>{let e=!0,n=()=>p().then(n=>{e&&(t(n.map(h)),a(!1))}).catch(()=>{e&&a(!0)});return n(),i.on(r.openGamesChanged,n),i.on(`connect`,n),()=>{e=!1,i.off(r.openGamesChanged,n),i.off(`connect`,n)}},[]),{games:e,error:n}}var _=o(),v=t.div`
  max-width: 480px;
  margin: 2rem auto;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
`,y=t.section`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`,b=t.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`,x=t.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
`,S=t.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  border: none;
  margin: 0;
  padding: 0;
`,C=t.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`,w=t.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid ${e=>e.theme.colors.text};
  border-radius: 4px;
`,T=t.div`
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
  overflow-wrap: anywhere;
`,E=t.span`
  font-size: 0.875rem;
  opacity: 0.75;
`,D=e=>e===`w`?`white`:`black`,O=()=>{let{games:e,error:t}=g(),r=a(),[i,o]=(0,u.useState)(l),[s,d]=(0,u.useState)(`auto`),[f,p]=(0,u.useState)(``),[h,O]=(0,u.useState)(!1),[k,A]=(0,u.useState)(!1),j=i.trim(),M=j.length>0,N=(e,t)=>{c(j),r(`/games/${e}`,{state:{playerName:j,preferredColor:t}})};return(0,_.jsxs)(v,{"data-testid":`open-games`,children:[(0,_.jsx)(`h2`,{children:`Open games`}),(0,_.jsxs)(b,{children:[(0,_.jsx)(`label`,{htmlFor:`open-games-player-name`,children:`Your name`}),(0,_.jsx)(`input`,{id:`open-games-player-name`,value:i,maxLength:30,onChange:e=>o(e.target.value),placeholder:`Enter your name to play`})]}),(0,_.jsxs)(y,{"aria-labelledby":`waiting-heading`,children:[(0,_.jsx)(`h3`,{id:`waiting-heading`,children:`Players waiting`}),t&&(0,_.jsx)(`p`,{children:`Couldn't reach the server. Retrying when it's back.`}),!t&&e===null&&(0,_.jsx)(`p`,{children:`Looking for games…`}),e?.length===0&&(0,_.jsx)(`p`,{children:`Nobody is waiting right now.`}),e&&e.length>0&&(0,_.jsx)(C,{children:e.map(e=>(0,_.jsxs)(w,{children:[(0,_.jsxs)(T,{children:[(0,_.jsxs)(`span`,{children:[e.playerName,` is waiting`]}),(0,_.jsxs)(E,{children:[`you'd play `,D(e.openColor)]})]}),(0,_.jsx)(n,{variant:`contained`,disabled:!M,"aria-label":`Join ${e.playerName}`,onClick:()=>N(e.gameId,D(e.openColor)),children:`Join`})]},e.gameId))})]}),(0,_.jsxs)(y,{"aria-labelledby":`create-heading`,children:[(0,_.jsx)(`h3`,{id:`create-heading`,children:`Start a new game`}),(0,_.jsxs)(x,{onSubmit:async e=>{e.preventDefault(),O(!0),A(!1);try{let{gameId:e}=await m();N(e,s===`auto`?void 0:s)}catch{A(!0),O(!1)}},children:[(0,_.jsxs)(S,{children:[(0,_.jsx)(`legend`,{children:`Play as`}),[`white`,`black`,`auto`].map(e=>(0,_.jsxs)(`label`,{children:[(0,_.jsx)(`input`,{type:`radio`,name:`color`,value:e,checked:s===e,onChange:()=>d(e)}),e===`auto`?`Either`:e[0].toUpperCase()+e.slice(1)]},e))]}),(0,_.jsx)(n,{type:`submit`,variant:`contained`,disabled:!M||h,children:`Create game`})]}),k&&(0,_.jsx)(`p`,{children:`Couldn't create a game. Is the server running?`})]}),(0,_.jsxs)(y,{"aria-labelledby":`join-heading`,children:[(0,_.jsx)(`h3`,{id:`join-heading`,children:`Have a game id?`}),(0,_.jsxs)(x,{onSubmit:e=>{e.preventDefault();let t=f.trim();t&&N(t)},children:[(0,_.jsxs)(b,{children:[(0,_.jsx)(`label`,{htmlFor:`join-game-id`,children:`Game id`}),(0,_.jsx)(`input`,{id:`join-game-id`,value:f,onChange:e=>p(e.target.value),placeholder:`Paste a game id`})]}),(0,_.jsx)(n,{type:`submit`,disabled:!M||!f.trim(),"aria-label":`Join by id`,children:`Join`})]})]})]})};export{O as OpenGames};