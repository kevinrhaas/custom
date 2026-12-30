let group, song, write, spec, scene
function reset(style,key) {
  group = new Subjects()
  scene = undefined
  spec = styles[style]
  begin(key)
}
function begin(key) {
  song={key,bars:16,tracks:Array.from({length:8},()=>({})),voice:{ops:[]},
    camera:{form:[],themes:[],labels:[],colors:[],rows:[]}}
  voiceFor(song,spec)
  write=writeMusic(song,spec)
}
function see(objects,colors) {
  group.observe(objects.map(([x,y,width,height,kind])=>({
    categories:[{categoryName:kind?'human':'region'}],
    boundingBox:{originX:x,originY:y,width,height}
  })),1,1,.5,colors)
  const visible = group.targets()
  // A landscape can have no discrete subjects. Let the overall color
  // introduce one theme, without drawing a spurious detection rectangle.
  if (!visible.length && group.frames >= 8) {
    if (!scene) {
      const rgb = appearance(colors,.5,.5,.86,.72)
      const seed = hash(rgb.map(v => Math.round(v*12)).join('-'))
      const id = group.next++
      scene = {id,...tint(id),cell:motif(seed,group.items),visits:1,
        x:.5,y:.5,size:.5,decay:1,motion:0,originX:0,originY:0,width:0,height:0}
    }
    return JSON.stringify([scene])
  }
  return JSON.stringify(visible.map(t=>({
    id:t.id,...tint(t.id),...t.box,cell:t.cell
  })))
}
function measure(index){
  const visible = group.snapshot()
  write(index, !visible.length && scene ? [scene] : visible)
  const f=song.camera.form[index]
  const notes=song.camera.rows[index].map(e=>({
    pitch:e.note,at:e.at,length:e.beats,
    velocity:Math.round(e.vel*Math.pow(song.tracks[e.track].vol/80,.64)*Math.pow(64/65,.65)),
    track:e.track
  }))
  return JSON.stringify({notes,theme:f.theme,answer:f.reply,hook:f.hook,section:f.movement})
}
