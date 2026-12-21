// helper func select
const $ = (e) => document.querySelector(e)

const datasetButtons = $(".chips").querySelectorAll(".dataset-button");

datasetButtons.forEach((b)=>{
    b.addEventListener('click',()=>{
        const selectedDataset = b.dataset.d

        // ..update active button 
        datasetButtons.forEach((btn) =>{
            const isActive = btn === b 
            btn.classList.toggle("on",isActive)
        })

         $(".chips").dispatchEvent(new CustomEvent("datasetchange",{
            detail:{
                dataset:selectedDataset
            }
         }));

    })


})