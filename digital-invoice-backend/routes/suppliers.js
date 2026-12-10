import Supplier from "../models/Supplier.js";
import { createCrudRouter } from "../utils/crud.js";

export default createCrudRouter(Supplier, { writeRole: "staff" });
