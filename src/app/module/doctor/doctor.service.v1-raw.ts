 
/*
 1. Search 
 2. Filtering
 3. Pagination
 4. Sorting


 5. Include : Related Data (e.g., appointments, reviews)
 6. Field selection 
 7. Meta : Total count, total pages, current page, etc.

 // searching & filtering
    searching = partial match ("cardio")
    filtering = exact match ("specialty=cardology")

*/

import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../lib/prisma";

type QueryParams = {
    //reserved word
    searchTerm ?: string; 
    page?: string;
    limit?: string;
    sortBy?: string;
    sortOrder?: string;
    fields?: string; // ?fields=id,name,user

    //filterable fields
    gender ?: string;
    experience ?: string;

    [key : string] : unknown
}


const getAllDoctors = async (query : QueryParams) => {

    //Step-1 : Pagination
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;

    //3rd page => page = 3, limit = 10 => page-1 = 1 * 10 = 20

    const skip = (page - 1) * limit;

    //Step-2 : Sort

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";

    let orderBy = {};

    if(sortBy.includes(".")){
        //nested object sorting
        // const [parent, child] = sortBy.split(".");
        const [relation, field] = sortBy.split("."); 
        // user.name => [user, name]

        orderBy = {
            [relation] : {
                [field] : sortOrder
            }
        }
    }else{
        orderBy = {
            [sortBy] : sortOrder
        }
    }

    // Step 3 - Searching 

    const searchConditions: Prisma.DoctorWhereInput[] = [];

    const searchableFields = ["name", "designation" , "specialties.specialty.title"];
    

    if(query.searchTerm){
        const searchTerm  = query.searchTerm;

        // searchConditions.push(
        //     { name: { contains: searchTerm, mode: "insensitive" } },
        //     { email: { contains: searchTerm, mode: "insensitive" } },
        //     { qualification: { contains: searchTerm, mode: "insensitive" } },
        //     { designation: { contains: searchTerm, mode: "insensitive" } },
        //     { currentWorkingPlace: { contains: searchTerm, mode: "insensitive" } },
        //     { registrationNumber: { contains: searchTerm, mode: "insensitive" } },
        // );

        searchableFields.forEach(field => {
            // searchConditions.push({
            //     [field] : {
            //         contains : searchTerm,
            //         mode : "insensitive",
            //     }
            // })

            if(field.includes(".")){
                if(field.split(".").length === 3){
                    //for 3 level nested field like specialties.specialty.title
                    const [relation, nestedField, nestedNestedField] = field.split(".");

                    searchConditions.push({
                        [relation]: {
                            some: {
                                [nestedField]: {
                                    [nestedNestedField]: {
                                        contains: searchTerm,
                                        mode: "insensitive",
                                    }
                                }
                            }
                        }
                    })
                }else if(field.split(".").length === 2){
                    //for 2 level nested field like user.name
                    const [relation, nestedField] = field.split(".");

                    searchConditions.push({
                        [relation]: {
                            [nestedField]: {
                                contains: searchTerm,
                                mode: "insensitive",
                            }
                        }
                    })
                } 
            } else {
                //1 level / plain object
                searchConditions.push({
                    [field]: {
                        contains: searchTerm,
                        mode: "insensitive",
                    }
                })
            }
        })

        // searchConditions.push({
        //     specialties:{
        //         some : {
        //             specialty :{
        //                 title :{
        //                     contains : searchTerm,
        //                     mode : "insensitive",
        //                 }
        //             }
        //         }
        //     }
        // })
    }

    //Step-4 : Filtering
    // const gender = "MALE";
    
    const filterableFields = ["designation", "gender"]

     
    const filterConditions = {} as Record<string, unknown>;

    

    // if(query.gender){
    //     filterConditions.gender = query.gender as Gender;
    // }

    // if(query.designation){
    //     filterConditions.designation = query.designation;
    // }

    filterableFields.forEach(field => {
        if(query[field]){
            filterConditions[field] = query[field]
        }
    }) 

    /**
     example 

     {
        gender : "Male",
        designation : "Orthopedic Surg"
     }
     */




    const doctors = await prisma.doctor.findMany({
        where :{
            // OR : searchConditions.length > 0 ? searchConditions : undefined,
            AND : [
                // ...searchConditions.length > 0 ? [{ OR : searchConditions }] : [],
                {
                    OR : searchConditions.length > 0 ? searchConditions : undefined
                },
                // {
                //     gender : "MALE",
                //     designation : "Orthopedic Surgeon"
                // },
                {
                    ...filterConditions
                }
            ]
        },
        skip,
        take: limit,
        // orderBy : {
        //     //1 layer
        //     // "name" : "asc"

        //     //2 layer / nested object
        //     // "user" : {
        //     //     "name" : "desc"
        //     // }
        //     [sortBy] : sortOrder // sortBy = user.name , name, createdAt
        // },
        orderBy,
        include:{
            user: true,
            specialties : {
                include : {
                    specialty : true
                }
            }
        }
    })

    return {
        data : doctors,
        meta : {
            page,
            limit,
            total : doctors.length,
            totalPages : Math.ceil(doctors.length / limit),
        }
    }
}


export const DoctorServiceV1Raw = {
    getAllDoctors,
}