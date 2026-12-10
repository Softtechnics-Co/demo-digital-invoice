import Store from "../models/Store.js";
import { createCrudRouter } from "../utils/crud.js";

export default createCrudRouter(Store, { populate: "site" });
