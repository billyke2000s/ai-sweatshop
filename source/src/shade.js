// The soft shading in corners and under furniture. three.js draws the whole office a second time to work it out.
// This one reads the depths left over from the first drawing instead, so the office is only drawn once a frame.
import * as T from 'three'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
export class Shade extends GTAOPass{
 constructor(scene,cam,w,h){super(scene,cam,w,h);this.normalRenderTarget.dispose();this.setGBuffer(new T.DepthTexture(1,1))}
 render(renderer,write,read){this.gtaoMaterial.uniforms.tDepth.value=this.pdMaterial.uniforms.tDepth.value=read.depthTexture;super.render(renderer,write,read)}
}
