import Category from "../models/Category.js";
import { createCrudRouter } from "../utils/crud.js";

export default createCrudRouter(Category, { writeRole: "staff" });
