import * as THREE from './vendor/three-r187/three.module.min.js';
import { GLTFLoader } from './vendor/three-r187/GLTFLoader.js';
import { RoomEnvironment } from './vendor/three-r187/RoomEnvironment.js';

export async function createOrbRenderer(canvas) {
  canvas.dataset.modelState = 'loading';
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.19, 1.19, 1.19, -1.19, .1, 20);
  camera.position.z = 5;
  const createEnvironment = () => {
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromScene(room, .035);
    room.dispose();
    pmrem.dispose();
    return target;
  };
  let environment = createEnvironment();
  scene.environment = environment.texture;
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 4, 5);
  const cyan = new THREE.DirectionalLight(0x42cfff, 1.1);
  cyan.position.set(3, 1, -1);
  const magenta = new THREE.DirectionalLight(0xe45bd5, .65);
  magenta.position.set(-3, 0, -1);
  scene.add(key, cyan, magenta);
  const modelGroup = new THREE.Group();
  scene.add(modelGroup);
  let model;
  const dispose = () => {
    const textures = new Set();
    model?.traverse(object => {
      object.geometry?.dispose();
      const materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : [];
      for (const material of materials) {
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
        material.dispose();
      }
    });
    for (const texture of textures) texture.dispose();
    environment?.dispose();
    renderer.dispose();
  };
  try {
    const gltf = await new GLTFLoader().loadAsync('/assets/mascota/orbita/orbita-v2.glb');
    model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const scale = 2 / Math.max(size.x, size.y, size.z);
    model.position.copy(center).multiplyScalar(-scale);
    model.scale.setScalar(scale);
    model.traverse(object => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material.envMapIntensity = 1.25;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
          if (material[key]) material[key].anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        }
      }
    });
    modelGroup.add(model);
    renderer.setSize(352, 352, false);
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    canvas.dataset.modelState = 'ready';
    canvas.dataset.model = 'orbita-v2';
  } catch (error) {
    canvas.dataset.modelState = 'error';
    dispose();
    throw error;
  }
  let resolution = 352;
  return {
    gl: renderer.getContext(),
    render(pose, nextResolution) {
      if (resolution !== nextResolution) {
        resolution = nextResolution;
        renderer.setSize(resolution, resolution, false);
      }
      modelGroup.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
      renderer.render(scene, camera);
    },
    contextLost() {
      environment.dispose();
      environment = null;
      scene.environment = null;
    },
    restore() {
      environment = createEnvironment();
      scene.environment = environment.texture;
      resolution = 0;
    },
    dispose
  };
}
