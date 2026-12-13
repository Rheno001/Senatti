import {Router} from'express';import {getPublic,listPublic}from'../controllers/products.controller.js';const r=Router();r.get('/',listPublic);r.get('/:slug',getPublic);export default r;
