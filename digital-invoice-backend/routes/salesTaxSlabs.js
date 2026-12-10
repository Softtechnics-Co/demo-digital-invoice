import SalesTaxSlab from "../models/SalesTaxSlab.js";
import { createCrudRouter } from "../utils/crud.js";

export default createCrudRouter(SalesTaxSlab, { writeRole: "staff" });
