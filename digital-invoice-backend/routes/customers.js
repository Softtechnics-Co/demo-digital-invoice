import Customer from "../models/Customer.js";
import { createCrudRouter } from "../utils/crud.js";

export default createCrudRouter(Customer, { populate: "site",writeRole: "staff" });
