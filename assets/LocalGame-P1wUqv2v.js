import{a as e}from"./rolldown-runtime-DoHqwKmD.js";import{t,u as n}from"./react-vendor-DG2dDPiG.js";import{t as r}from"./GameBoard-3Y_0bAcz.js";import{P as i,R as a,W as o,c as s,j as c}from"./gameSockets-DbniFT7X.js";import{c as l}from"./index-BRxCVJmE.js";var u=e(n()),d=t(),f=o.form`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 80vh;
  gap: 1.5rem;
`,p=o.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
`;function m({onStart:e}){let[t,n]=(0,u.useState)(``),[r,o]=(0,u.useState)(``),m=l();function h(n){n.preventDefault(),m(c()),m(a([{username:t,eloScore:1,color:`w`,type:0},{username:r,eloScore:2,color:`b`,type:0}])),m(i(0)),e()}return(0,d.jsxs)(f,{onSubmit:h,"data-testid":`local-game-setup-form`,children:[(0,d.jsxs)(p,{children:[(0,d.jsx)(`label`,{htmlFor:`white-player`,children:`White Player Name`}),(0,d.jsx)(`input`,{id:`white-player`,value:t,onChange:e=>n(e.target.value),placeholder:`John Doe`})]}),(0,d.jsxs)(p,{children:[(0,d.jsx)(`label`,{htmlFor:`black-player`,children:`Black Player Name`}),(0,d.jsx)(`input`,{id:`black-player`,value:r,onChange:e=>o(e.target.value),placeholder:`Mary Jane`})]}),(0,d.jsx)(s,{type:`submit`,children:`Start Game`})]})}var h=()=>{let[e,t]=(0,u.useState)(!1);return e?(0,d.jsx)(r,{}):(0,d.jsx)(m,{onStart:()=>t(!0)})};export{h as LocalGame};