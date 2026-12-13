export const backgrounds=[
  {id:'gradient',name:'Gradiente',preview:'linear-gradient(125deg,#d8e6d9,#f9f5e8,#f1d8c6)',light:[[252,250,245],[204,226,211],[247,217,194]],dark:[[33,34,31],[38,68,59],[77,54,43]]},
  {id:'paper',name:'Papel',preview:'#eee9dd',solid:['#f4f0e7','#272622']},
  {id:'mist',name:'Névoa',preview:'linear-gradient(125deg,#d3e3ed,#edf1f2,#dbd8ee)',light:[[249,250,251],[197,222,234],[222,212,240]],dark:[[29,34,41],[35,61,77],[63,48,83]]},
  {id:'moss',name:'Musgo',preview:'linear-gradient(125deg,#b9c8a8,#ebead6,#d2dcaa)',light:[[246,245,228],[181,207,162],[217,226,163]],dark:[[30,36,29],[44,69,45],[65,75,43]]},
  {id:'clay',name:'Argila',preview:'linear-gradient(125deg,#d5b2a8,#f5e9dc,#ecc9a3)',light:[[251,243,231],[231,190,175],[245,209,166]],dark:[[38,29,29],[73,46,48],[76,52,38]]}
]

export function backgroundOption(id){
  return backgrounds.find(option=>option.id===id)??backgrounds[0]
}

export function customColor(value,fallback){
  return typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value:fallback
}
