import bpy,os
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath('assets/Estate.glb'))
for o in bpy.context.scene.objects:
 if o.type=='MESH':
  o.select_set(True)
 else:o.select_set(False)
bpy.ops.object.camera_add(location=(-22,-65,43))
camera=bpy.context.object
camera.rotation_euler=(Vector((0,0,1.8))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=36
sc=bpy.context.scene
sc.camera=camera
bpy.ops.object.light_add(type='SUN', location=(-15,-15,30))
bpy.context.object.data.energy=2.2
bpy.context.object.rotation_euler=(.45,-.55,0)
sc.world=bpy.data.worlds.new("Lake daylight")
sc.world.color=(.65,.69,.76)
sc.render.engine='CYCLES'
sc.cycles.samples=16
for a in bpy.context.screen.areas:
 if a.type=='VIEW_3D':
  a.spaces.active.region_3d.view_perspective='CAMERA'
  a.spaces.active.shading.color_type='MATERIAL'
bpy.ops.file.pack_all()
print('MESHES',sum(o.type=='MESH' for o in sc.objects))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('assets/Qiting.blend'),compress=True)
