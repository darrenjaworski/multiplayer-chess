import{a as e}from"./rolldown-runtime-DoHqwKmD.js";import{t,u as n}from"./react-vendor-DG2dDPiG.js";import{t as r}from"./GameBoard-BHei9mHL.js";import{P as i,R as a,W as o,c as s,j as c,p as l}from"./gameSockets-HSs9R6rC.js";import{c as u}from"./index-B0QkuqLo.js";var d=e(n()),f=t(),p=o.form`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 80vh;
  gap: 1.5rem;
`,m=o.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
`;function h({onStart:e}){let[t,n]=(0,d.useState)(``),[r,o]=(0,d.useState)(``),h=u();function g(n){n.preventDefault(),h(c()),h(a([{username:t.trim(),eloScore:1,color:`w`,type:l.humanLocal},{username:r.trim(),eloScore:2,color:`b`,type:l.humanLocal}])),h(i(0)),e()}return(0,f.jsxs)(p,{onSubmit:g,"data-testid":`local-game-setup-form`,children:[(0,f.jsxs)(m,{children:[(0,f.jsx)(`label`,{htmlFor:`white-player`,children:`White Player Name`}),(0,f.jsx)(`input`,{id:`white-player`,value:t,onChange:e=>n(e.target.value),placeholder:`John Doe`})]}),(0,f.jsxs)(m,{children:[(0,f.jsx)(`label`,{htmlFor:`black-player`,children:`Black Player Name`}),(0,f.jsx)(`input`,{id:`black-player`,value:r,onChange:e=>o(e.target.value),placeholder:`Mary Jane`})]}),(0,f.jsx)(s,{type:`submit`,children:`Start Game`})]})}var g=()=>{let[e,t]=(0,d.useState)(!1);return e?(0,f.jsx)(r,{}):(0,f.jsx)(h,{onStart:()=>t(!0)})};export{g as LocalGame};